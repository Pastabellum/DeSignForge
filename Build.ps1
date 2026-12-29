$f="C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
& "$f\csc.exe" /nologo /codepage:65001 /target:winexe /win32icon:DeSignForge.ico /r:System.Drawing.dll /r:System.Windows.Forms.dll '/resource:Source\Split.xaml,Split.xaml' '/resource:Index Library.jsx,Index.jsx' '/resource:Apply Preset.jsx,Transfer.jsx' /out:DeSignForge.exe /resource:Source\Library.xaml,Library.xaml /r:System.Xaml.dll /r:"$f\WPF\WindowsBase.dll" /r:"$f\WPF\PresentationCore.dll" /r:"$f\WPF\PresentationFramework.dll" Source\Library.cs Source\Banner.cs Source\Transfer.cs Source\Split.cs Source\Updates.cs Source\Appearance.cs /resource:Source\Themes.xaml,Themes.xaml


