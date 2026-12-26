@echo off
chcp 65001 >nul
echo ============================================================
echo FlowerShop Cloudflare launcher
echo Static files to deploy: %~dp0cloudflare-dist
echo Open URL: https://huadianglxt.yangdev.qzz.io/
echo Keep this window open; Cloudflare access requires ngrok online.
echo ============================================================
call "%~dp0start.bat" --cloudflare %*
