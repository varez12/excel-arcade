<?php
// Mengarahkan http://localhost/excel-edugame/ agar langsung menyajikan hasil build di dist/
// tanpa mengganggu vite dev / npm run build dan tanpa mengubah URL di browser.
$distHtml = __DIR__ . '/dist/index.html';
if (!is_file($distHtml)) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=UTF-8');
    echo "Folder dist/ belum tersedia. Jalankan: npm run build";
    exit;
}

$html = file_get_contents($distHtml);
$html = preg_replace('/<head>/i', "<head>\n    <base href=\"./dist/\" />", $html, 1);

header('Content-Type: text/html; charset=UTF-8');
header('Cache-Control: no-cache');
echo $html;
