set -eu
node dump.cjs
g++ -O3 -std=c++17 -fopenmp oven.cpp -l:libembree4.so.4 -o oven
OMP_NUM_THREADS=2 ./oven "$@"
node pack-light.cjs
