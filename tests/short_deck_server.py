import sys; sys.path.insert(0,'/home/claude/project')
import app as a
from game import engine
orig = engine.Game.__init__
def init(self, names, seed=None):
    orig(self, names, seed); self.deck = self.deck[:int(sys.argv[2])]
engine.Game.__init__ = init
a.app.run(port=int(sys.argv[1]))
