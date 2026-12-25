#!/bin/bash
# TestFlight'a yükler: derle → imzasız arşiv → ön imza → Apple hesabıyla imzala ve gönder.
#   Önce ios/App/App.xcodeproj'da CURRENT_PROJECT_VERSION'ı (uygulama ve widget, dört yerde) bir artır (aynı numara ikinci kez yüklenemez), sonra: npm run testflight
# Xcode'da Apple hesabı açık olmalı. Sunucu adresi .env.production.local'dan gelir.
set -euo pipefail
cd "$(dirname "$0")/.."
export VITE_FULL= ; unset VITE_API_URL
P=ios/App/App.xcodeproj
N=$(sed -n 's/.*CURRENT_PROJECT_VERSION = \([0-9]*\);.*/\1/p' $P/project.pbxproj | head -1)
A="$HOME/Library/Developer/Xcode/Archives/$(date +%F)/Sayfa-$N.xcarchive"
APP="$A/Products/Applications/App.app"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT

if [ "${1:-}" != "--yalniz-yukle" ]; then
  [ -e "$A" ] && { echo "Sayfa-$N arşivi zaten var: sürüm numarasını artır ya da --yalniz-yukle ver."; exit 1; }
  npm run cap:sync
  xcodebuild -quiet -project $P -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath "$A" CODE_SIGNING_ALLOWED=NO archive
fi

# Arşivde imza olmazsa Apple "Invalid Signature" ile geri çevirir: önce kütüphaneler ve widget, sonra uygulama (izinleriyle).
for f in "$APP"/Frameworks/*; do codesign -f -s - "$f"; done
codesign -f -s - --entitlements ios/App/BookWidget/BookWidget.entitlements "$APP/PlugIns/BookWidget.appex"
codesign -f -s - --entitlements ios/App/App/App.entitlements "$APP"
codesign --verify --deep --strict "$APP"
grep -rqE "https://" "$APP/public/assets" && ! grep -rq "http://localhost:8787" "$APP/public/assets" || { echo "Pakette yerel sunucu adresi var."; exit 1; }

cat > "$T/exp.plist" <<X
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>destination</key><string>upload</string><key>teamID</key><string>HD7KS6FH3T</string><key>signingStyle</key><string>automatic</string><key>manageAppVersionAndBuildNumber</key><false/></dict></plist>
X
xcodebuild -exportArchive -archivePath "$A" -exportOptionsPlist "$T/exp.plist" -exportPath "$T/out" -allowProvisioningUpdates
echo "Sayfa 1.0 ($N) yüklendi; Apple işlemesi birkaç dakika sürer."
