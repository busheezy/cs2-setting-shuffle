param(
    [ValidatePattern('^(?:[A-Z]|[0-9]|F[1-9]|F1[0135-9]|F2[0-4])$')]
    [string]$Key = 'F13',
    [ValidateSet('Alt', 'Control', 'Shift')]
    [string[]]$Modifiers = @(),
    [ValidateRange(1, 65535)]
    [int]$Port = 5173
)

$ErrorActionPreference = 'Stop'
$modifierFlags = @{ Alt = 1; Control = 2; Shift = 4 }
$flags = 0x4000
foreach ($modifier in $Modifiers) {
    $flags = $flags -bor $modifierFlags[$modifier]
}

$virtualKey = [int][char]$Key.ToUpperInvariant()[0]
if ($Key.Length -gt 1) {
    $virtualKey = 0x6F + [int]$Key.Substring(1)
}

Add-Type -TypeDefinition @"
using System;
using System.ComponentModel;
using System.Net;
using System.Runtime.InteropServices;

public static class ShuffleHotkey
{
    [StructLayout(LayoutKind.Sequential)]
    private struct Message
    {
        public IntPtr Window;
        public uint Id;
        public UIntPtr WParam;
        public IntPtr LParam;
        public uint Time;
        public int X;
        public int Y;
        public uint Private;
    }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnregisterHotKey(IntPtr window, int id);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int GetMessageW(out Message message, IntPtr window, uint min, uint max);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern UIntPtr SetTimer(IntPtr window, UIntPtr id, uint interval, IntPtr callback);

    [DllImport("user32.dll")]
    private static extern bool KillTimer(IntPtr window, UIntPtr id);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int key);

    public static void Listen(uint modifiers, uint key, int port, string shortcut)
    {
        if (!RegisterHotKey(IntPtr.Zero, 1, modifiers, key))
            throw new Win32Exception(Marshal.GetLastWin32Error());

        var timer = UIntPtr.Zero;
        try
        {
            timer = SetTimer(IntPtr.Zero, UIntPtr.Zero, 15, IntPtr.Zero);
            if (timer == UIntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());

            const int applyKey = 0x7D;
            bool applyWasDown = GetAsyncKeyState(applyKey) < 0;
            Console.WriteLine("Registered global shuffle hotkey: " + shortcut);
            Message message;
            int result;
            while ((result = GetMessageW(out message, IntPtr.Zero, 0, 0)) > 0)
            {
                if (message.Id == 0x0312) Send(port, "POST");
                if (message.Id != 0x0113 || message.WParam != timer) continue;

                bool applyIsDown = GetAsyncKeyState(applyKey) < 0;
                if (applyIsDown && !applyWasDown) Send(port, "PUT");
                applyWasDown = applyIsDown;
            }
            if (result < 0) throw new Win32Exception(Marshal.GetLastWin32Error());
        }
        finally
        {
            if (timer != UIntPtr.Zero) KillTimer(IntPtr.Zero, timer);
            UnregisterHotKey(IntPtr.Zero, 1);
        }
    }

    private static void Send(int port, string method)
    {
        try
        {
            var endpoint = "http://127.0.0.1:" + port + "/api/shuffle";
            var request = (HttpWebRequest)WebRequest.Create(endpoint);
            request.Method = method;
            request.Proxy = null;
            request.AllowAutoRedirect = false;
            request.Headers["X-Setting-Shuffle"] = "local";
            request.ContentLength = 0;
            request.Timeout = 2000;
            using (request.GetResponse()) { }
        }
        catch (WebException error)
        {
            if (error.Response == null)
            {
                Console.Error.WriteLine(error.Message);
                return;
            }
            using (var response = (HttpWebResponse)error.Response)
            {
                if (response.StatusCode != HttpStatusCode.Conflict)
                    Console.Error.WriteLine(error.Message);
            }
        }
    }
}
"@

$shortcut = (@($Modifiers) + $Key) -join '+'

[ShuffleHotkey]::Listen($flags, $virtualKey, $Port, $shortcut)
