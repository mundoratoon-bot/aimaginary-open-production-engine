import sys,time,pyarrow.parquet as pq
W,So,E,N=-79.548,8.940,-79.500,8.990
theme,t=sys.argv[1:]
from overturemaps import core
t0=time.time()
r=core.record_batch_reader(t,(W,So,E,N),'2026-12-16.0',stac=False)
tb=r.read_all(); pq.write_table(tb,f'osm/{t}.parquet'); print(t,tb.num_rows,round(time.time()-t0),'s')
