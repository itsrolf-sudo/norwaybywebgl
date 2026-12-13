set -eu
node dump.cjs
g++ -O3 -std=c++17 -fopenmp oven.cpp -l:libembree4.so.4 -o oven
OMP_NUM_THREADS=2 ./oven "$@"
gzip -cn9 points.bin > lamps.gz
gzip -cn9 circuits.bin > circuits.gz
node -e "require('sharp')(require('fs').readFileSync('radiance.bin'),{raw:{width:2048,height:2848,channels:3}}).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('room.jpg')"
