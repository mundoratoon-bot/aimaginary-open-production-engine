import sys,time,pyarrow.parquet as pq
from overturemaps import core
t=sys.argv[1];t0=time.time()
tb=core.record_batch_reader(t,(-82.43,23.10,-82.32,23.17),'2026-12-16.0',stac=False).read_all()
pq.write_table(tb,f'osm/{t}.parquet');print(t,tb.num_rows,round(time.time()-t0),'s')
