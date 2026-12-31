import shots,runpy
from shots import V
def hero(t):
 eye=V([-6.45,4.97,12.55]);target=V([-.65,.69,1.87])
 # Off-centre composition leaves the page title clear of the spacecraft.
 return 0,eye+V([70,0,0]),target+V([70,0,0]),32.,-12.,70.,[-.33,.72,.58],.91,0.,13.
shots.camera=hero
runpy.run_path('render.py',run_name='__main__')
