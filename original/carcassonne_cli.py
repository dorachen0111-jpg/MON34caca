import random

# ==================================================
# 校園版卡卡頌 - 動態無限地圖 + 精準切口合體整合版
# ==================================================


def format_edge_label(edge_code):
    """將內部邊緣代碼轉換為方便玩家閱讀的顯示名稱。"""
    if edge_code == "土地":
        return "土地"
    # 例如 "紅樓_切1" -> "紅樓(切口A)"
    parts = edge_code.split("_")
    building_name = parts[0]
    cut_tag = "A" if parts[1] == "切1" else "B"
    return f"{building_name}(切口{cut_tag})"


# ==================================================
# 三、板塊管理
# ==================================================

def rotate_tile(tile, turns):
    """旋轉板塊，每次旋轉90度。"""
    rotated = {
        **tile,
        "edges": dict(tile["edges"]),
        "meeples": list(tile["meeples"]),
    }

    for _ in range(turns % 4):
        old = rotated["edges"]
        rotated["edges"] = {
            "top": old["left"],
            "right": old["top"],
            "bottom": old["right"],
            "left": old["bottom"],
        }

    return rotated


def get_neighbors(coord):
    """取得上下左右相鄰座標與對應邊緣配對（無邊界限制）：((nx, ny), self_edge, neighbor_edge)"""
    x, y = coord
    return [
        ((x, y - 1), "top", "bottom"),
        ((x + 1, y), "right", "left"),
        ((x, y + 1), "bottom", "top"),
        ((x - 1, y), "left", "right"),
    ]


def is_edge_compatible(my_edge_code, nb_edge_code):
    """
    判斷兩張相鄰板塊的接壤邊緣是否合法：
    1. 土地只能接土地
    2. 建築切口只能接對應的另一半切口（例如 紅樓_切1 只能接 紅樓_切1）
    """
    if my_edge_code == "土地" or nb_edge_code == "土地":
        return my_edge_code == "土地" and nb_edge_code == "土地"

    return my_edge_code == nb_edge_code


def is_building_on_board(board, building_name):
    """檢查棋盤上是否已經放過該棟建築的板塊。"""
    for tile in board.values():
        if tile is not None and tile["placed"] and tile["type"] == "building" and tile["name"] == building_name:
            return True
    return False


def can_place_tile_at(board, coord, tile):
    """
    檢查板塊是否可放在 coord（不限 6x4 邊界，可自由向外延伸）：
    1. 該位置尚未放置板塊
    2. 至少與一張「已放置的板塊」相鄰
    3. 與所有相鄰「已放置板塊」的接壤邊緣必須精準吻合
    4. 若此建築已存在於場上，新板塊必須透過「建築切口」直接與場上同棟建築相連（禁止草地背對背分離）
    """
    if coord in board and board[coord] is not None and board[coord]["placed"]:
        return False, "該位置已經有板塊了。"

    neighbors = get_neighbors(coord)
    has_placed_neighbor = False
    connects_to_same_building_cut = False

    for nb_coord, my_edge, nb_edge in neighbors:
        nb_tile = board.get(nb_coord)
        if nb_tile is not None and nb_tile["placed"]:
            has_placed_neighbor = True
            my_code = tile["edges"][my_edge]
            nb_code = nb_tile["edges"][nb_edge]

            if not is_edge_compatible(my_code, nb_code):
                return (
                    False,
                    f"與相鄰板塊 ({nb_coord[0]}, {nb_coord[1]}) 邊緣不符（需為「{format_edge_label(nb_code)}」，目前為「{format_edge_label(my_code)}」）。",
                )

            if (
                tile["type"] == "building"
                and my_code != "土地"
                and nb_tile["type"] == "building"
                and nb_tile["name"] == tile["name"]
            ):
                connects_to_same_building_cut = True

    if not has_placed_neighbor:
        return False, "板塊必須接著已放置的板塊放置（上下左右需有已放上的板塊）。"

    # 防止同一棟建築透過草地背對背分開
    if tile["type"] == "building" and is_building_on_board(board, tile["name"]):
        if not connects_to_same_building_cut:
            return (
                False,
                f"場上已經有「{tile['name']}」了！新的「{tile['name']}」必須從對應切口直接接上原建築，不能背對背分開。",
            )

    return True, "可放置"


def get_valid_placements(board, tile):
    """動態掃描所有已放置板塊的四周空位，找出合法可放置的座標。"""
    candidate_coords = set()
    for (x, y), placed_tile in board.items():
        if placed_tile is not None and placed_tile["placed"]:
            for nb_coord, _, _ in get_neighbors((x, y)):
                if nb_coord not in board or board[nb_coord] is None:
                    candidate_coords.add(nb_coord)

    valid_coords = []
    for coord in sorted(candidate_coords, key=lambda c: (c[1], c[0])):
        ok, _ = can_place_tile_at(board, coord, tile)
        if ok:
            valid_coords.append(coord)
    return valid_coords


# ==================================================
# 九、遊戲操作
# ==================================================

def choose_rotation(tile):
    """讓玩家選擇板塊旋轉角度。"""
    while True:
        try:
            angle = input("請輸入旋轉角度（0、90、180、270）：")
            angle = int(angle)

            if angle not in [0, 90, 180, 270]:
                print("角度輸入錯誤！")
                continue

            return rotate_tile(tile, angle // 90)

        except ValueError:
            print("請輸入數字！")


def choose_placement(board, tile):
    """讓玩家選擇放置座標（可輸入負數或大於 5 的座標向外延伸）。"""
    while True:
        raw = input("請輸入放置座標 X Y（例如 1 0 或 -1 0，輸入 q 放棄此牌）：").strip()
        if raw.lower() == "q":
            return None

        parts = raw.split()
        if len(parts) != 2:
            print("請輸入兩個數字，格式為：X Y（例如 1 0）。")
            continue

        try:
            x, y = int(parts[0]), int(parts[1])
        except ValueError:
            print("座標請輸入整數！")
            continue

        ok, reason = can_place_tile_at(board, (x, y), tile)
        if ok:
            return (x, y)
        print(f"❌ 無法放置：{reason}")


# 1. 初始化玩家（自動分配不同米寶符號）
def initialize_players():
    players = []
    symbols = ["①", "②"]
    print("===== 校園版卡卡頌（無限延伸地圖＋精準切口合體版） =====")

    for i in range(2):
        while True:
            name = input(f"請輸入第 {i + 1} 位玩家的名稱：").strip()
            if name == "":
                print("名稱不能空白，請重新輸入。")
            elif any(player["name"] == name for player in players):
                print("這個名稱已經有人使用，請重新輸入。")
            else:
                break

        players.append({
            "name": name,
            "meeples": 6,
            "score": 0,
            "buildings": [],
            "symbol": symbols[i],
        })
        print(f"👉 玩家 [{name}] 的專屬米寶符號為：{symbols[i]}\n")

    return players


# 2. 初始化動態棋盤與地圖版塊（起始版塊放在 (0, 0)）
def initialize_board():
    raw_tiles = [
        # --- 紅樓 ---
        {"type": "building", "name": "紅樓", "number": 1, "edges": {"top": "土地", "right": "紅樓_切1", "bottom": "紅樓_切2", "left": "土地"}},
        {"type": "building", "name": "紅樓", "number": 2, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "紅樓_切1"}},
        {"type": "building", "name": "紅樓", "number": 3, "edges": {"top": "紅樓_切2", "right": "土地", "bottom": "土地", "left": "土地"}},

        # --- 誠正大樓 ---
        {"type": "building", "name": "誠正大樓", "number": 1, "edges": {"top": "土地", "right": "誠正大樓_切1", "bottom": "土地", "left": "土地"}},
        {"type": "building", "name": "誠正大樓", "number": 2, "edges": {"top": "土地", "right": "土地", "bottom": "誠正大樓_切2", "left": "誠正大樓_切1"}},
        {"type": "building", "name": "誠正大樓", "number": 3, "edges": {"top": "誠正大樓_切2", "right": "土地", "bottom": "土地", "left": "土地"}},

        # --- 中山館 ---
        {"type": "building", "name": "中山館", "number": 1, "edges": {"top": "土地", "right": "中山館_切1", "bottom": "中山館_切2", "left": "土地"}},
        {"type": "building", "name": "中山館", "number": 2, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "中山館_切1"}},
        {"type": "building", "name": "中山館", "number": 3, "edges": {"top": "中山館_切2", "right": "土地", "bottom": "土地", "left": "土地"}},

        # --- 文薈樓 ---
        {"type": "building", "name": "文薈樓", "number": 1, "edges": {"top": "土地", "right": "文薈樓_切1", "bottom": "文薈樓_切2", "left": "土地"}},
        {"type": "building", "name": "文薈樓", "number": 2, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "文薈樓_切1"}},
        {"type": "building", "name": "文薈樓", "number": 3, "edges": {"top": "文薈樓_切2", "right": "土地", "bottom": "土地", "left": "土地"}},

        # --- 麗文書局 ---
        {"type": "building", "name": "麗文書局", "number": 1, "edges": {"top": "土地", "right": "麗文書局_切1", "bottom": "麗文書局_切2", "left": "土地"}},
        {"type": "building", "name": "麗文書局", "number": 2, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "麗文書局_切1"}},
        {"type": "building", "name": "麗文書局", "number": 3, "edges": {"top": "麗文書局_切2", "right": "土地", "bottom": "土地", "left": "土地"}},

        # --- 土地（草地／校園景物版塊） ---
        {"type": "land", "name": "土地", "number": 1, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 2, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 3, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 4, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 5, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 6, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 7, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 8, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
        {"type": "land", "name": "土地", "number": 9, "edges": {"top": "土地", "right": "土地", "bottom": "土地", "left": "土地"}},
    ]

    board = {}
    deck = [
        {
            **tile,
            "placed": False,
            "meeple": None,
            "meeple_symbol": None,
            "meeples": [],
        }
        for tile in raw_tiles
    ]
    random.shuffle(deck)

    start_tile = deck.pop(0)
    start_tile["placed"] = True
    board[(0, 0)] = start_tile

    return board, deck


# 3. 初始化遊戲
def initialize_game():
    players = initialize_players()
    board, tile_deck = initialize_board()

    return {
        "players": players,
        "board": board,
        "tile_deck": tile_deck,
    }


# 顯示單張板塊的四邊資訊
def print_tile_edges(tile):
    e = tile["edges"]
    print(
        f"   四邊：上={format_edge_label(e['top'])} | "
        f"右={format_edge_label(e['right'])} | "
        f"下={format_edge_label(e['bottom'])} | "
        f"左={format_edge_label(e['left'])}"
    )


# 4. 動態顯示棋盤狀態（自動隨板塊延伸調整顯示範圍）
def display_board(board):
    placed_coords = [coord for coord, t in board.items() if t is not None and t["placed"]]
    min_x = min(c[0] for c in placed_coords) - 1
    max_x = max(c[0] for c in placed_coords) + 1
    min_y = min(c[1] for c in placed_coords) - 1
    max_y = max(c[1] for c in placed_coords) + 1

    print("\n===== 校園動態地圖現況（可自由向外延伸） =====")
    print("「．」代表可繼續延伸的空格｜建築後方符號（如 ①、②）代表駐守米寶\n")

    header = "        " + "".join([f"X={x:^6}" for x in range(min_x, max_x + 1)])
    print(header)
    print("-" * len(header))

    for y in range(min_y, max_y + 1):
        row_str = f"Y={y:>3} |"
        for x in range(min_x, max_x + 1):
            tile = board.get((x, y))
            if tile is None or not tile["placed"]:
                symbol = "．"
            else:
                if tile["type"] == "building":
                    symbol = f"{tile['name'][:2]}#{tile['number']}"
                else:
                    symbol = "土地"

                if tile["meeple"] is not None and tile["meeple_symbol"]:
                    symbol += tile["meeple_symbol"]

            row_str += f"{symbol:^8}"
        print(row_str)

    print("-" * len(header) + "\n")


# 5. 檢查玩家是否還有米寶
def check_meeple(player):
    return player["meeples"] > 0


# 6. 玩家回合
def player_turn(game, current_player):
    player = game["players"][current_player]
    board = game["board"]
    tile_deck = game["tile_deck"]

    print("\n" + "=" * 40)
    print(f"現在輪到玩家：{player['name']} ({player['symbol']})")
    print(f"剩餘米寶：{player['meeples']} 隻")
    print(f"牌堆剩餘版塊數：{len(tile_deck)} 張")
    print("=" * 40)

    display_board(board)

    if not tile_deck:
        print("地圖牌堆已經抽完！")
        return

    # 步驟一：抽地圖牌
    drawn_tile = tile_deck.pop(0)

    print(f"\n📦 {player['name']} 抽到了地圖版塊！")
    if drawn_tile["type"] == "building":
        print(f"   類型：建築 ➔ 【{drawn_tile['name']}】 (編號 #{drawn_tile['number']})")
    else:
        print(f"   類型：土地 ➔ 【{drawn_tile['name']}】 (編號 #{drawn_tile['number']})")
    print_tile_edges(drawn_tile)

    # 步驟二：旋轉板塊並檢查是否有可接續放置的位置
    while True:
        rotated_tile = choose_rotation(drawn_tile)
        valid_coords = get_valid_placements(board, rotated_tile)
        print_tile_edges(rotated_tile)

        if valid_coords:
            print(f"✅ 目前可接續放置的座標：{valid_coords}")
            break

        print("⚠️ 此角度目前沒有可接續放置的空位，請重新選擇旋轉角度（若四向皆不可放，請輸入 0 後在選位時輸入 q 放棄）。")
        drawn_tile = rotated_tile

    # 步驟三：選擇放置座標
    target_coord = choose_placement(board, rotated_tile)
    if target_coord is None:
        print(f"👉 {player['name']} 放棄放置此版塊，本回合結束。")
        return

    rotated_tile["placed"] = True
    board[target_coord] = rotated_tile
    print(f"📌 已將版塊放置在座標 X={target_coord[0]}, Y={target_coord[1]}！")

    # 步驟四：判斷是否可以放置米寶
    if rotated_tile["type"] != "building":
        print("👉 這是「土地」版塊，無法放置米寶，本回合結束。")
        return

    if not check_meeple(player):
        print("👉 你的米寶已經用完了，無法放置米寶，本回合結束。")
        return

    # 步驟五：詢問玩家是否要在這張放置的版塊放米寶
    while True:
        choice = input(
            f"是否要在剛剛放置的 [{rotated_tile['name']}#{rotated_tile['number']}] (X={target_coord[0]}, Y={target_coord[1]}) 放置米寶？（是／否）："
        ).strip()

        if choice == "是":
            rotated_tile["meeple"] = player["name"]
            rotated_tile["meeple_symbol"] = player["symbol"]
            rotated_tile["meeples"].append({
                "player": player["name"],
                "symbol": player["symbol"],
            })
            player["meeples"] -= 1
            print(f"🎉 {player['name']} 成功在 [{rotated_tile['name']}] 放置米寶！")
            print(f"剩餘米寶數量：{player['meeples']} 隻")
            break
        elif choice == "否":
            print(f"{player['name']} 選擇放棄在本張版塊放置米寶。")
            break
        else:
            print("請輸入「是」或「否」。")


# 7. 切換玩家
def switch_player(current_player):
    return 1 - current_player


# 8. 檢查遊戲是否結束
def check_game_over(game):
    players = game["players"]
    tile_deck = game["tile_deck"]

    if not tile_deck:
        return True

    if all(p["meeples"] == 0 for p in players):
        return True

    return False


# 9. 計算分數
def calculate_scores(game):
    buildings = ["紅樓", "誠正大樓", "文薈樓", "中山館", "麗文書局"]
    players = game["players"]
    board = game["board"]

    print("\n===== 校園建築計分結果 =====")

    for building in buildings:
        tile_count = sum(
            1 for tile in board.values()
            if tile is not None and tile["placed"] and tile["type"] == "building" and tile["name"] == building
        )

        building_meeples = {}
        for tile in board.values():
            if tile is not None and tile["placed"] and tile["type"] == "building" and tile["name"] == building:
                for m_info in tile["meeples"]:
                    m_name = m_info["player"]
                    building_meeples[m_name] = building_meeples.get(m_name, 0) + 1

        print(f"\n📍 {building}（已放置 {tile_count} 塊版塊）：")
        if not building_meeples:
            print("  - 這棟建築沒有人放置米寶，不計分。")
            continue

        for name, count in building_meeples.items():
            print(f"  - {name} 投入了 {count} 隻米寶")

        p1 = players[0]["name"]
        p2 = players[1]["name"]
        c1 = building_meeples.get(p1, 0)
        c2 = building_meeples.get(p2, 0)

        owner = None
        if c1 > c2:
            owner = p1
        elif c2 > c1:
            owner = p2

        if owner is not None:
            for player in players:
                if player["name"] == owner:
                    player["score"] += 3
                    player["buildings"].append(building)
            print(f"  👉 建築擁有者：{owner}！獲得 3 分！")
        else:
            print("  👉 雙方米寶數量相同，本棟建築平手／無人得分。")


# 10. 顯示最終結果與勝負
def display_final_result(players):
    print("\n" + "=" * 40)
    print("               遊戲結束")
    print("=" * 40)

    for player in players:
        print(f"\n玩家：{player['name']} ({player['symbol']})")
        print(f"總分：{player['score']} 分")
        print(f"佔領建築數量：{len(player['buildings'])} 棟")
        if player["buildings"]:
            print("佔領的建築：" + "、".join(player["buildings"]))
        else:
            print("沒有成功佔領任何建築。")

    player1 = players[0]
    player2 = players[1]

    print("\n===== 最終勝負結果 =====")
    if player1["score"] > player2["score"]:
        print(f"🏆 恭喜 {player1['name']} ({player1['symbol']}) 獲得勝利！")
    elif player2["score"] > player1["score"]:
        print(f"🏆 恭喜 {player2['name']} ({player2['symbol']}) 獲得勝利！")
    else:
        if len(player1["buildings"]) > len(player2["buildings"]):
            print(f"🏆 恭喜 {player1['name']} ({player1['symbol']}) 獲得勝利！")
        elif len(player2["buildings"]) > len(player1["buildings"]):
            print(f"🏆 恭喜 {player2['name']} ({player2['symbol']}) 獲得勝利！")
        else:
            print("🤝 雙方積分與佔領建築相同，平手！")

    print("=" * 40)


# 11. 主程式
def main():
    game = initialize_game()
    current_player = 0
    round_number = 1

    while not check_game_over(game):
        print(f"\n******** 第 {round_number} 回合 ********")
        player_turn(game, current_player)

        current_player = switch_player(current_player)
        round_number += 1

    print("\n牌堆已抽完或遊戲條件達成，遊戲結束！")

    calculate_scores(game)
    display_final_result(game["players"])


if __name__ == "__main__":
    main()
