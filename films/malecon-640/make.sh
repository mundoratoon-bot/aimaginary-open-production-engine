# bash make.sh real.mp4 tag
set -e; mkdir -p out/part entrega
python3 - <<'P'
import json,os,time
n=json.load(open('need.json'))
for _ in range(200):
    if all(os.path.exists(f'out/wire/{f:05d}.jpg') for f in n): break
    time.sleep(3)
P
printf '%s\n' "A 0 3" "A 1 3" "A 2 3" "B 0 4" "B 1 4" "B 2 4" "B 3 4" | xargs -P 4 -L1 bash -c 'python3 edit.py $0 '"$1"' out/part/$0$1.mp4 $1 $2'
for v in A B; do ls out/part/$v?.mp4 | sed "s|.*|file '$PWD/&'|" > out/part/$v.txt; ffmpeg -y -v error -f concat -safe 0 -i out/part/$v.txt -c copy out/part/$v.mp4
n=pantalla_partida; [ $v = B ] && n=codigo_y_resultado; python3 mixfinal.py $v out/part/$v.mp4 entrega/malecon640_${n}_$2.mp4
python3 qc/.claude/skills/shot-qc/scripts/shot_qc.py entrega/malecon640_${n}_$2.mp4 --ratio 16:9 --audio --multi-shot | tr -d '\n '; echo
ffmpeg -hide_banner -nostats -i entrega/malecon640_${n}_$2.mp4 -af ebur128=peak=true -vn -f null - 2>&1 | grep -E "I:|Peak:" | tail -2; done; ls -la entrega
