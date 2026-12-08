import sys, runpy
# run a Blender script with "--"-style args under the bpy module
script, *args = sys.argv[1:]
sys.argv = [script, '--'] + args
runpy.run_path(script, run_name='__main__')
