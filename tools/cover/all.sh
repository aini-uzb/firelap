cd /d/GameTools/cover; export THR=10
bash run.sh wide 1920 1080 44 street; bash run.sh wide 1920 1080 44 nofx
for f in 31 28; do RF=$f bash run.sh wide 1920 1080 36 ring; mv fire_ring_wide.npy fire_ring${f}_wide.npy; done
bash run.sh wide 3840 2160 40 full; bash run.sh wide 3840 2160 10 matte; bash run.sh wide 3840 2160 48 ring
bash run.sh tall 2400 3600 36 full; bash run.sh tall 2400 3600 10 matte; bash run.sh tall 2400 3600 48 ring
echo ВСЁ
