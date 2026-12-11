#!/bin/sh
# sitemap.xml의 모든 주소를 IndexNow(Bing·네이버 등)에 알린다. 구글은 IndexNow 미지원.
# 배포가 끝난 뒤에 실행할 것 — 키 파일(<키>.txt)이 사이트에 올라가 있어야 접수된다.
set -eu
cd "$(dirname "$0")/.."
HOST=hwip.dshs.dev
KEY_FILE=$(ls | grep -E '^[0-9a-f]{32}\.txt$')
KEY=${KEY_FILE%.txt}
URLS=$(sed -n 's:.*<loc>\(.*\)</loc>.*:"\1":p' sitemap.xml | paste -sd, -)
BODY="{\"host\":\"$HOST\",\"key\":\"$KEY\",\"keyLocation\":\"https://$HOST/$KEY_FILE\",\"urlList\":[$URLS]}"
fail=0
for endpoint in https://api.indexnow.org/indexnow https://searchadvisor.naver.com/indexnow; do
  code=$(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json; charset=utf-8' -d "$BODY" "$endpoint") || code=000
  echo "$endpoint -> $code"
  case $code in 200|202) ;; *) fail=1 ;; esac
done
exit $fail
