@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [1/3] 새 대회·코스 확인
call npm run meta --silent || goto :err
echo [2/3] 기록 변환
call npm run build --silent || goto :err
echo [3/3] GitHub에 올리기
git add -A
git commit -m "기록 갱신 %date%" >nul
git push || goto :err
echo.
echo 완료. 1~2분 뒤 홈페이지에 반영됩니다. (아임웹 코드의 ?v= 숫자를 오늘 날짜로 바꾸면 바로 보입니다)
pause
exit /b 0
:err
echo.
echo 오류가 났습니다. 위 메시지를 Claude에게 보여 주세요.
pause
exit /b 1
