"""規則參數與常數集中處。"""
LAND = "土地"
SIDES = ("top", "right", "bottom", "left")
ANGLES = (0, 90, 180, 270)

MEEPLES_PER_PLAYER = 6
SYMBOLS = ("①", "②")
SCORE_PER_BUILDING = 3

# 洗牌前的牌堆順序（與原程式 raw_tiles 相同，確保固定種子可比對）
DECK_BUILDING_ORDER = ["紅樓", "誠正大樓", "中山館", "文薈樓", "麗文書局"]
# 計分順序（與原程式 calculate_scores 相同）
SCORING_ORDER = ["紅樓", "誠正大樓", "文薈樓", "中山館", "麗文書局"]
LAND_TILE_COUNT = 9

# 各建築三塊板塊的「旋轉前」切口定義：{side: 切口代碼後綴}
_STD = [{"right": "切1", "bottom": "切2"}, {"left": "切1"}, {"top": "切2"}]
_CZ = [{"right": "切1"}, {"bottom": "切2", "left": "切1"}, {"top": "切2"}]
BUILDING_CUTS = {
    "紅樓": _STD,
    "中山館": _STD,
    "文薈樓": _STD,
    "麗文書局": _STD,
    "誠正大樓": _CZ,
}

PHASE_LABELS = {
    "draw": "待抽牌",
    "rotate": "待旋轉",
    "place": "待放置",
    "meeple": "待放米寶",
    "over": "終局",
}
