# DeSignForge Studio · Windows icon update 1.1

RC4 and later include the icon and shortcuts. These separate steps are for older Studio installations.

Close Studio, extract the complete ZIP and double-click Install-Icon.cmd. For a nonstandard install, drag the installed Studio folder onto that file. Launch from the new DeSignForge Studio shortcut. If a pinned icon stays generic, unpin it and pin the new shortcut.

The updater uses the Python runtime, C# sources and resources in the installed Windows Studio RC3 package, the .NET Framework compiler and Windows PowerShell. It builds a new copy of DeSignForge.exe with the anvil and pen nib embedded and adds a local DeSignForge.ico. It updates the current user's DeSignForge Studio shortcuts on the desktop and Start menu and retires the original Start menu command only if its contents match the stock launcher. The Illustrator panel, Chrome extension and project files stay untouched.

Keep the backup path printed by the installer. To undo, close Studio, restore the backed-up executable and any previous icon in the Studio folder, remove the new shortcuts, and restore any saved Start and Desktop shortcuts to the respective folders without the Start- or Desktop- prefix. Reapply after reinstalling the original RC3 release.

For just one shortcut, keep DeSignForge.ico in a permanent folder and select it under shortcut Properties > Change Icon > Browse.
