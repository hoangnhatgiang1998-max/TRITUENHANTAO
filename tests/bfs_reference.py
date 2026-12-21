"""
Module cài đặt thuật toán Tìm kiếm theo chiều rộng (Breadth-First Search - BFS)
phục vụ độc lập cho việc kiểm chứng tính đúng đắn và tính tối ưu của thuật toán A*.

Quy tắc áp dụng đồng nhất với backend/astar.py:
    - Di chuyển 4 hướng: Lên (-1, 0), Xuống (1, 0), Trái (0, -1), Phải (0, 1).
    - Chi phí mỗi bước di chuyển: 1.
    - Giá trị ô: 0 là ô trống (đi qua được), 1 là tường (không được đi qua).
    - Điểm Start hoặc End nằm trên tường (1) -> không tồn tại đường đi hợp lệ.
"""

from collections import deque

DIRECTIONS_4 = [
    (-1, 0),  # Lên
    (1, 0),   # Xuống
    (0, -1),  # Trái
    (0, 1),   # Phải
]


def reconstruct_bfs_path(parent, start_node, end_node):
    """Truy vết đường đi từ end_node ngược về start_node theo bảng parent."""
    path = []
    current = end_node
    while current is not None:
        path.append([current[0], current[1]])
        if current == start_node:
            break
        current = parent.get(current)
    path.reverse()
    return path


def solve_bfs(maze, start, end):
    """
    Tìm đường đi ngắn nhất từ start đến end bằng thuật toán BFS trên lưới không trọng số.
    Vì mọi bước di chuyển đều có chi phí bằng 1, BFS luôn đảm bảo tìm ra đường đi
    có số bước ít nhất nếu tồn tại đường đi.

    Trả về dictionary:
        - found (bool): Có tìm thấy đường đi hay không.
        - path (list): Danh sách tọa độ [[r, c], ...] từ Start đến End.
        - visited (int): Số lượng ô đã lấy ra duyệt khỏi hàng đợi.
        - path_length (int): Số bước di chuyển trên đường đi ngắn nhất.
    """
    if not maze or not maze[0]:
        return {"found": False, "path": [], "visited": 0, "path_length": 0}

    rows = len(maze)
    cols = len(maze[0])
    start_node = (int(start[0]), int(start[1]))
    end_node = (int(end[0]), int(end[1]))

    # Kiểm tra tọa độ nằm trong phạm vi mê cung
    if not (0 <= start_node[0] < rows and 0 <= start_node[1] < cols):
        return {"found": False, "path": [], "visited": 0, "path_length": 0}
    if not (0 <= end_node[0] < rows and 0 <= end_node[1] < cols):
        return {"found": False, "path": [], "visited": 0, "path_length": 0}

    # Nếu Start hoặc End nằm trên ô tường (1) -> không thể đi
    if maze[start_node[0]][start_node[1]] == 1 or maze[end_node[0]][end_node[1]] == 1:
        return {"found": False, "path": [], "visited": 0, "path_length": 0}

    queue = deque([start_node])
    discovered = {start_node}
    parent = {start_node: None}
    visited_count = 0

    while queue:
        current = queue.popleft()
        visited_count += 1

        if current == end_node:
            shortest_path = reconstruct_bfs_path(parent, start_node, end_node)
            return {
                "found": True,
                "path": shortest_path,
                "visited": visited_count,
                "path_length": max(0, len(shortest_path) - 1),
            }

        cur_r, cur_c = current
        for dr, dc in DIRECTIONS_4:
            nr, nc = cur_r + dr, cur_c + dc
            neighbor = (nr, nc)

            if (
                0 <= nr < rows
                and 0 <= nc < cols
                and maze[nr][nc] == 0
                and neighbor not in discovered
            ):
                discovered.add(neighbor)
                parent[neighbor] = current
                queue.append(neighbor)

    return {
        "found": False,
        "path": [],
        "visited": visited_count,
        "path_length": 0,
    }
