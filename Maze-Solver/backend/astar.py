"""
Module cài đặt thuật giải tìm kiếm A* (A-Star) tìm đường đi ngắn nhất trong mê cung 2 chiều.

Công thức đánh giá:
    f(n) = g(n) + h(n)
Trong đó:
    - g(n): Chi phí thực tế từ ô bắt đầu (Start) đến ô hiện tại n (mỗi bước = 1).
    - h(n): Khoảng cách Manhattan từ ô n đến ô kết thúc (End): |r1 - r2| + |c1 - c2|.
"""

# 4 hướng di chuyển hợp lệ: Lên, Xuống, Trái, Phải
DIRECTIONS = [
    (-1, 0),  # Lên
    (1, 0),   # Xuống
    (0, -1),  # Trái
    (0, 1),   # Phải
]

STEP_COST = 1


def manhattan_distance(pos1, pos2):
    """
    Tính hàm ước lượng heuristic h(n) bằng khoảng cách Manhattan giữa hai tọa độ (row, col).
    Công thức: h(n) = |x1 - x2| + |y1 - y2|
    """
    return abs(pos1[0] - pos2[0]) + abs(pos1[1] - pos2[1])


def get_valid_neighbors(maze, position):
    """
    Tìm các ô lân cận hợp lệ theo 4 hướng (Lên, Xuống, Trái, Phải).
    Chỉ nhận các ô nằm trong phạm vi mê cung và không phải là tường (giá trị == 0).
    """
    rows = len(maze)
    cols = len(maze[0])
    cur_row, cur_col = position
    neighbors = []

    for d_row, d_col in DIRECTIONS:
        next_row = cur_row + d_row
        next_col = cur_col + d_col

        # Kiểm tra nằm trong biên mê cung và ô đó là ô trống (0)
        if 0 <= next_row < rows and 0 <= next_col < cols:
            if maze[next_row][next_col] == 0:
                neighbors.append((next_row, next_col))

    return neighbors


def select_best_node(open_list, f_score, h_score):
    """
    Chọn ô tiếp theo trong danh sách Open có giá trị f(n) nhỏ nhất.
    Nếu nhiều ô có cùng giá trị f(n), ưu tiên ô có h(n) nhỏ hơn (gần đích hơn).
    """
    best_node = open_list[0]
    best_key = (f_score[best_node], h_score[best_node])

    for node in open_list[1:]:
        current_key = (f_score[node], h_score[node])
        if current_key < best_key:
            best_node = node
            best_key = current_key

    return best_node


def reconstruct_path(parent, start_node, end_node):
    """
    Truy vết đường đi ngắn nhất từ đích (end_node) ngược về điểm xuất phát (start_node)
    thông qua bảng lưu vết cha (parent), sau đó đảo ngược lại theo thứ tự Start -> End.
    """
    path = []
    current = end_node

    while current is not None:
        path.append([current[0], current[1]])
        if current == start_node:
            break
        current = parent.get(current)

    path.reverse()
    return path


def format_parent_coord(parent_node):
    """Chuyển tọa độ nút cha (row, col) sang dạng mảng [row, col] hoặc None nếu là nút gốc Start."""
    if parent_node is None:
        return None
    return [parent_node[0], parent_node[1]]


def create_step_snapshot(
    current, open_list, closed_list, g_score, h_score, f_score, parent, final_path=None
):
    """
    Tạo bản ghi trạng thái thực tế của một bước duyệt để phục vụ trực quan hóa và giải thích trên Frontend.
    Lưu tọa độ ô đang xét, giá trị (g, h, f), nút cha (parent), danh sách Open (kèm chi tiết từng nút),
    danh sách Closed, và lưu thêm đường đi cuối cùng khi đã tìm thấy đích.
    """
    open_details = [
        {
            "coord": [r, c],
            "g": g_score[(r, c)],
            "h": h_score[(r, c)],
            "f": f_score[(r, c)],
            "parent": format_parent_coord(parent.get((r, c))),
        }
        for (r, c) in open_list
    ]

    step_data = {
        "current": [current[0], current[1]],
        "open": [[r, c] for (r, c) in open_list],
        "open_details": open_details,
        "closed": [[r, c] for (r, c) in closed_list],
        "g": g_score[current],
        "h": h_score[current],
        "f": f_score[current],
        "parent": format_parent_coord(parent.get(current)),
    }

    if final_path is not None:
        step_data["path"] = final_path

    return step_data


def build_discovered_nodes_summary(open_set, closed_set, g_score, h_score, f_score, parent, path_set):
    """
    Tổng hợp thông tin thực tế (g, h, f, parent, trạng thái danh sách) của toàn bộ các ô
    đã được thuật toán A* đưa vào Open List hoặc Closed List.
    """
    node_details = {}
    all_discovered = closed_set.union(open_set)

    for node in all_discovered:
        r, c = node
        key = f"{r},{c}"
        if node in path_set:
            group = "path"
        elif node in closed_set:
            group = "closed"
        else:
            group = "open"

        node_details[key] = {
            "coord": [r, c],
            "g": g_score[node],
            "h": h_score[node],
            "f": f_score[node],
            "parent": format_parent_coord(parent.get(node)),
            "group": group,
        }

    return node_details


def solve_astar(maze, start, end):
    """
    Thực thi thuật toán A* tìm đường đi ngắn nhất từ start đến end trên ma trận maze.

    Tham số:
        - maze: Ma trận 2 chiều chứa 0 (ô trống) và 1 (tường).
        - start: Tọa độ điểm bắt đầu [row, col] hoặc (row, col).
        - end: Tọa độ điểm kết thúc [row, col] hoặc (row, col).

    Trả về dictionary gồm:
        - found (bool): True nếu tìm thấy đường đi, False nếu không có đường đi.
        - path (list): Danh sách tọa độ [[r, c], ...] từ Start đến End.
        - steps (list): Lịch sử chi tiết từng bước duyệt của thuật toán.
        - visited (int): Tổng số ô đã được duyệt (đưa vào Closed List).
        - path_length (int): Số bước di chuyển trên đường đi ngắn nhất.
    """
    if not maze or not maze[0]:
        return {
            "found": False,
            "path": [],
            "steps": [],
            "visited": 0,
            "path_length": 0,
            "node_details": {},
        }

    rows = len(maze)
    cols = len(maze[0])
    start_node = (int(start[0]), int(start[1]))
    end_node = (int(end[0]), int(end[1]))

    # Kiểm tra tọa độ Start và End phải nằm trong phạm vi (rows x cols) của mê cung
    if not (0 <= start_node[0] < rows and 0 <= start_node[1] < cols):
        return {
            "found": False,
            "path": [],
            "steps": [],
            "visited": 0,
            "path_length": 0,
            "node_details": {},
        }

    if not (0 <= end_node[0] < rows and 0 <= end_node[1] < cols):
        return {
            "found": False,
            "path": [],
            "steps": [],
            "visited": 0,
            "path_length": 0,
            "node_details": {},
        }

    # Kiểm tra an toàn nếu điểm bắt đầu hoặc kết thúc rơi vào ô tường
    if maze[start_node[0]][start_node[1]] == 1 or maze[end_node[0]][end_node[1]] == 1:
        return {
            "found": False,
            "path": [],
            "steps": [],
            "visited": 0,
            "path_length": 0,
            "node_details": {},
        }

    # Khởi tạo Open List (các ô chờ xét) và Closed List (các ô đã duyệt xong)
    open_list = [start_node]
    open_set = {start_node}

    closed_list = []
    closed_set = set()

    # Bảng lưu chi phí g, h, f và bảng truy vết ô cha (parent)
    g_score = {start_node: 0}
    h_score = {start_node: manhattan_distance(start_node, end_node)}
    f_score = {start_node: g_score[start_node] + h_score[start_node]}
    parent = {start_node: None}

    # Danh sách lưu lịch sử từng bước tìm kiếm
    steps = []

    while open_list:
        # 1. Lấy ô có giá trị f = g + h nhỏ nhất ra khỏi Open List
        current = select_best_node(open_list, f_score, h_score)
        open_list.remove(current)
        open_set.remove(current)

        # 2. Đưa ô hiện tại vào Closed List (đánh dấu đã duyệt)
        closed_list.append(current)
        closed_set.add(current)

        # 3. Kiểm tra nếu đã đến ô đích (End)
        if current == end_node:
            shortest_path = reconstruct_path(parent, start_node, end_node)
            path_set = {(coord[0], coord[1]) for coord in shortest_path}
            steps.append(
                create_step_snapshot(
                    current=current,
                    open_list=open_list,
                    closed_list=closed_list,
                    g_score=g_score,
                    h_score=h_score,
                    f_score=f_score,
                    parent=parent,
                    final_path=shortest_path,
                )
            )
            return {
                "found": True,
                "path": shortest_path,
                "steps": steps,
                "visited": len(closed_list),
                "path_length": max(0, len(shortest_path) - 1),
                "node_details": build_discovered_nodes_summary(
                    open_set, closed_set, g_score, h_score, f_score, parent, path_set
                ),
            }

        # 4. Xét các ô lân cận theo 4 hướng (Lên, Xuống, Trái, Phải)
        for neighbor in get_valid_neighbors(maze, current):
            tentative_g = g_score[current] + STEP_COST

            # Nếu ô lân cận đã nằm trong Closed List và không có chi phí tốt hơn thì bỏ qua
            if neighbor in closed_set:
                if tentative_g >= g_score.get(neighbor, float("inf")):
                    continue
                # Trường hợp tổng quát nếu tìm được đường tốt hơn thì mở lại ô này
                closed_list.remove(neighbor)
                closed_set.remove(neighbor)

            # Nếu phát hiện ô mới hoặc tìm thấy đường đi có chi phí g nhỏ hơn đến neighbor
            if neighbor not in open_set or tentative_g < g_score[neighbor]:
                parent[neighbor] = current
                g_score[neighbor] = tentative_g
                h_score[neighbor] = manhattan_distance(neighbor, end_node)
                f_score[neighbor] = g_score[neighbor] + h_score[neighbor]

                if neighbor not in open_set:
                    open_list.append(neighbor)
                    open_set.add(neighbor)

        # 5. Lưu lại trạng thái sau khi hoàn tất xét các lân cận của ô hiện tại
        steps.append(
            create_step_snapshot(
                current=current,
                open_list=open_list,
                closed_list=closed_list,
                g_score=g_score,
                h_score=h_score,
                f_score=f_score,
                parent=parent,
            )
        )

    # Trường hợp duyệt hết Open List nhưng không thể đi tới đích
    return {
        "found": False,
        "path": [],
        "steps": steps,
        "visited": len(closed_list),
        "path_length": 0,
        "node_details": build_discovered_nodes_summary(
            open_set, closed_set, g_score, h_score, f_score, parent, set()
        ),
    }
