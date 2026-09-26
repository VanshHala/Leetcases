Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('c:\Users\vansh\OneDrive\Desktop\WEB\LeetCases\frontend\public\icon.jpg')
$img.Save('c:\Users\vansh\OneDrive\Desktop\WEB\LeetCases\frontend\public\icon.png', [System.Drawing.Imaging.ImageFormat]::Png)
$img.Dispose()
Remove-Item 'c:\Users\vansh\OneDrive\Desktop\WEB\LeetCases\frontend\public\icon.jpg'
