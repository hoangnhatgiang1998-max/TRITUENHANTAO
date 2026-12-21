"""
Chương trình kiểm thử tự động kiểm chứng tính đúng đắn và tính tối ưu của thuật toán A*
thông qua đối chiếu trực tiếp với thuật toán chuẩn BFS trên cùng dữ liệu đầu vào.

Cách chạy:
    1. Chạy báo cáo chi tiết trực tiếp:
       python tests/test_astar_vs_bfs.py
    2. Chạy qua unittest chuẩn của Python:
       python -m unittest discover -s tests -v
"""

import copy
import os
import random
import sys
import unittest

# Đảm bảo hiển thị tiếng Việt UTF-8 chính xác trên Windows PowerShell / CMD khi chạy trực tiếp bằng python
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Bổ sung đường dẫn gốc dự án và thư mục backend để import module không phụ thuộc thư mục đứng hiện tại
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BACKEND_DIR = os.path.join(PROJECT_ROOT, "backend")
for path_entry in (PROJECT_ROOT, BACKEND_DIR):
    if path_entry not in sys.path:
        sys.path.insert(0, path_entry)

from astar import solve_astar  # noqa: E402
from tests.bfs_reference import solve_bfs  # noqa: E402

GRID_SIZE = 20
RANDOM_SEED = 2026
NUM_RANDOM_MAZES = 50


def validate_path_integrity(maze, start, end, path, expected_length):
    """
    Kiểm tra tính hợp lệ vật lý của đường đi trả về từ thuật toán:
        - Điểm đầu trùng start, điểm cuối trùng end.
        - Số bước di chuyển khớp expected_length.
        - Mọi ô đều nằm trong biên và là ô trống (giá trị 0, không xuyên tường).
        - Hai ô liên tiếp chỉ di chuyển đúng 1 bước theo 4 hướng (Manhattan == 1).
    """
    rows = len(maze)
    cols = len(maze[0])

    if not isinstance(path, list) or len(path) == 0:
        return "Danh sách đường đi rỗng dù found=True."

    if path[0] != [start[0], start[1]]:
        return f"Điểm đầu đường đi {path[0]} không khớp Start {list(start)}."

    if path[-1] != [end[0], end[1]]:
        return f"Điểm cuối đường đi {path[-1]} không khớp End {list(end)}."

    if len(path) - 1 != expected_length:
        return f"Số bước len(path)-1 ({len(path) - 1}) khác path_length ({expected_length})."

    for idx, coord in enumerate(path):
        r, c = coord
        if not (0 <= r < rows and 0 <= c < cols):
            return f"Ô thứ {idx} ({r}, {c}) vượt ngoài biên mê cung {rows}x{cols}."
        if maze[r][c] != 0:
            return f"Đường đi đi xuyên qua tường tại ô ({r}, {c})."

    for idx in range(len(path) - 1):
        r1, c1 = path[idx]
        r2, c2 = path[idx + 1]
        step_dist = abs(r1 - r2) + abs(c1 - c2)
        if step_dist != 1:
            return (
                f"Bước di chuyển không hợp lệ (không phải 4 hướng chi phí 1) "
                f"từ {path[idx]} đến {path[idx + 1]}."
            )

    return None


def generate_seeded_random_cases(seed=RANDOM_SEED, count=NUM_RANDOM_MAZES, size=GRID_SIZE):
    """
    Sinh 50 mê cung ngẫu nhiên kích thước 20x20 hoàn toàn tái lập được bằng seed cố định.
    Mật độ tường trải đều từ 20% đến 38% kết hợp các cặp tọa độ Start/End đa dạng.
    """
    rng = random.Random(seed)
    densities = [0.20, 0.25, 0.28, 0.32, 0.38]
    cases = []

    for i in range(count):
        density = densities[i % len(densities)]
        maze = [
            [1 if rng.random() < density else 0 for _ in range(size)]
            for _ in range(size)
        ]

        # 25 mê cung đầu cố định Start=(0,0), End=(19,19); 25 mê cung sau chọn ngẫu nhiên Start != End
        if i < count // 2:
            start = [0, 0]
            end = [size - 1, size - 1]
        else:
            sr, sc = rng.randrange(size), rng.randrange(size)
            er, ec = rng.randrange(size), rng.randrange(size)
            while (sr, sc) == (er, ec):
                er, ec = rng.randrange(size), rng.randrange(size)
            start = [sr, sc]
            end = [er, ec]

        # Đảm bảo ô Start và End là ô trống (0) theo chuẩn thiết kế mê cung
        maze[start[0]][start[1]] = 0
        maze[end[0]][end[1]] = 0

        cases.append(
            {
                "id": f"RND-{i + 1:02d}",
                "category": "random",
                "description": f"Mê cung ngẫu nhiên #{i + 1:02d} (20x20, mật độ tường ~{int(density * 100)}%)",
                "maze": maze,
                "start": start,
                "end": end,
            }
        )

    return cases


def build_special_edge_cases(size=GRID_SIZE):
    """
    Tạo bộ các trường hợp kiểm thử đặc biệt kích thước 20x20 theo yêu cầu:
        1. Mê cung không có tường.
        2. Mê cung có nhiều tường (hành lang zíc-zắc + bẫy chữ U + nhiều đường dài/ngắn).
        3. Start trùng End.
        4. End bị tường chặn (gồm cả tường bao kín 4 hướng quanh End và chính ô End là tường).
        5. Start bị tường chặn (gồm cả tường bao kín 4 hướng quanh Start và chính ô Start là tường).
        6. Không tồn tại đường đi đến đích (tường cắt ngang chia đôi mê cung).
    """
    cases = []

    # 1. Mê cung 20x20 không có tường
    empty_maze = [[0] * size for _ in range(size)]
    cases.append(
        {
            "id": "SPEC-01",
            "category": "special",
            "description": "Mê cung 20x20 không có tường",
            "maze": empty_maze,
            "start": [0, 0],
            "end": [size - 1, size - 1],
        }
    )

    # 2. Mê cung 20x20 có nhiều tường (zíc-zắc nhiều vách ngăn nhưng vẫn thông suốt tới đích)
    heavy_walls_maze = [[0] * size for _ in range(size)]
    for r in range(0, size - 1):
        heavy_walls_maze[r][4] = 1
        heavy_walls_maze[r][12] = 1
    for r in range(1, size):
        heavy_walls_maze[r][8] = 1
        heavy_walls_maze[r][16] = 1
    # Thêm bẫy chữ U giữa hành lang (cột 5..6, chừa lối đi qua cột 7) để kiểm tra khả năng vòng tránh bẫy
    heavy_walls_maze[10][5] = 1
    heavy_walls_maze[10][6] = 1
    heavy_walls_maze[9][6] = 1
    cases.append(
        {
            "id": "SPEC-02",
            "category": "special",
            "description": "Mê cung 20x20 có nhiều tường zíc-zắc và bẫy chữ U",
            "maze": heavy_walls_maze,
            "start": [0, 0],
            "end": [size - 1, size - 1],
        }
    )

    # 3. Start trùng End
    same_pos_maze = [[0] * size for _ in range(size)]
    same_pos_maze[9][10] = 1
    same_pos_maze[10][9] = 1
    cases.append(
        {
            "id": "SPEC-03",
            "category": "special",
            "description": "Điểm Start trùng điểm End tại [10, 10]",
            "maze": same_pos_maze,
            "start": [10, 10],
            "end": [10, 10],
        }
    )

    # 4a. End bị tường chặn xung quanh 4 phía
    end_surrounded_maze = [[0] * size for _ in range(size)]
    end_surrounded_maze[size - 2][size - 1] = 1
    end_surrounded_maze[size - 1][size - 2] = 1
    cases.append(
        {
            "id": "SPEC-04A",
            "category": "special",
            "description": "Điểm End [19, 19] bị tường bao kín hoàn toàn các hướng",
            "maze": end_surrounded_maze,
            "start": [0, 0],
            "end": [size - 1, size - 1],
        }
    )

    # 4b. Chính ô End nằm trực tiếp trên tường (giá trị 1)
    end_on_wall_maze = [[0] * size for _ in range(size)]
    end_on_wall_maze[size - 1][size - 1] = 1
    cases.append(
        {
            "id": "SPEC-04B",
            "category": "special",
            "description": "Điểm End [19, 19] nằm trực tiếp trên ô tường (maze[end] == 1)",
            "maze": end_on_wall_maze,
            "start": [0, 0],
            "end": [size - 1, size - 1],
        }
    )

    # 5a. Start bị tường chặn xung quanh 4 phía
    start_surrounded_maze = [[0] * size for _ in range(size)]
    start_surrounded_maze[0][1] = 1
    start_surrounded_maze[1][0] = 1
    cases.append(
        {
            "id": "SPEC-05A",
            "category": "special",
            "description": "Điểm Start [0, 0] bị tường bao kín hoàn toàn các hướng",
            "maze": start_surrounded_maze,
            "start": [0, 0],
            "end": [size - 1, size - 1],
        }
    )

    # 5b. Chính ô Start nằm trực tiếp trên tường (giá trị 1)
    start_on_wall_maze = [[0] * size for _ in range(size)]
    start_on_wall_maze[0][0] = 1
    cases.append(
        {
            "id": "SPEC-05B",
            "category": "special",
            "description": "Điểm Start [0, 0] nằm trực tiếp trên ô tường (maze[start] == 1)",
            "maze": start_on_wall_maze,
            "start": [0, 0],
            "end": [size - 1, size - 1],
        }
    )

    # 6. Không tồn tại đường đi đến đích (tường ngăn đôi mê cung thành 2 vùng độc lập)
    disconnected_maze = [[0] * size for _ in range(size)]
    for c in range(size):
        disconnected_maze[10][c] = 1
    cases.append(
        {
            "id": "SPEC-06",
            "category": "special",
            "description": "Không tồn tại đường đi (bức tường ngang chia cắt hoàn toàn mê cung)",
            "maze": disconnected_maze,
            "start": [2, 2],
            "end": [17, 17],
        }
    )

    return cases


def evaluate_single_case(case):
    """
    Thực thi cả A* và BFS trên bản sao độc lập của cùng một mê cung,
    kiểm tra toàn bộ điều kiện đúng đắn và tối ưu.
    """
    maze = case["maze"]
    start = list(case["start"])
    end = list(case["end"])

    astar_res = solve_astar(copy.deepcopy(maze), list(start), list(end))
    bfs_res = solve_bfs(copy.deepcopy(maze), list(start), list(end))

    errors = []

    # 1. So sánh trạng thái tìm thấy đường đi (Completeness)
    if astar_res["found"] != bfs_res["found"]:
        errors.append(
            f"Sai lệch trạng thái found: A*={astar_res['found']} nhưng BFS={bfs_res['found']}."
        )

    same_length = False

    if astar_res["found"] and bfs_res["found"]:
        # 2. So sánh độ dài đường đi ngắn nhất (Optimality)
        if astar_res["path_length"] == bfs_res["path_length"]:
            same_length = True
        else:
            errors.append(
                f"Độ dài đường đi không tối ưu: A*={astar_res['path_length']} != BFS={bfs_res['path_length']}."
            )

        # 3. Kiểm tra tính hợp lệ từng ô của đường đi A*
        path_err = validate_path_integrity(
            maze, start, end, astar_res["path"], astar_res["path_length"]
        )
        if path_err:
            errors.append(f"Đường đi A* không hợp lệ: {path_err}")
    elif not astar_res["found"] and not bfs_res["found"]:
        # Cả hai cùng xác nhận không tồn tại đường đi
        same_length = astar_res["path_length"] == 0 and bfs_res["path_length"] == 0
        if astar_res["path"] != [] or astar_res["path_length"] != 0:
            errors.append(
                f"Khi không tìm thấy đường, A* phải trả về path=[] và path_length=0 "
                f"(thực tế: path={astar_res['path']}, path_length={astar_res['path_length']})."
            )

    return {
        "id": case["id"],
        "category": case["category"],
        "description": case["description"],
        "start": start,
        "end": end,
        "astar_found": astar_res["found"],
        "bfs_found": bfs_res["found"],
        "astar_length": astar_res["path_length"],
        "bfs_length": bfs_res["path_length"],
        "astar_visited": astar_res["visited"],
        "bfs_visited": bfs_res["visited"],
        "same_length": same_length,
        "passed": len(errors) == 0,
        "errors": errors,
    }


def run_verification_suite():
    """Chạy toàn bộ 50 mê cung ngẫu nhiên (seed=2026) và các trường hợp đặc biệt, tổng hợp kết quả."""
    random_cases = generate_seeded_random_cases()
    special_cases = build_special_edge_cases()
    all_cases = random_cases + special_cases

    results = [evaluate_single_case(case) for case in all_cases]

    def summarize(subset):
        total = len(subset)
        both_found = sum(1 for r in subset if r["astar_found"] and r["bfs_found"])
        both_not_found = sum(1 for r in subset if (not r["astar_found"]) and (not r["bfs_found"]))
        same_path_len_when_found = sum(
            1 for r in subset if r["astar_found"] and r["bfs_found"] and r["same_length"]
        )
        same_path_len_all = sum(1 for r in subset if r["same_length"])
        failures = [r for r in subset if not r["passed"]]
        return {
            "total": total,
            "both_found": both_found,
            "both_not_found": both_not_found,
            "same_path_len_when_found": same_path_len_when_found,
            "same_path_len_all": same_path_len_all,
            "failures": failures,
        }

    return {
        "seed": RANDOM_SEED,
        "grid_size": f"{GRID_SIZE}x{GRID_SIZE}",
        "results": results,
        "random_summary": summarize([r for r in results if r["category"] == "random"]),
        "special_summary": summarize([r for r in results if r["category"] == "special"]),
        "overall_summary": summarize(results),
    }


def print_verification_report(report):
    """In báo cáo đối chiếu chi tiết ra màn hình console."""
    rnd = report["random_summary"]
    spec = report["special_summary"]
    overall = report["overall_summary"]

    print("=" * 78)
    print("BÁO CÁO KIỂM CHỨNG TÍNH ĐÚNG ĐẮN VÀ TỐI ƯU CỦA THUẬT TOÁN A* SO VỚI BFS")
    print("=" * 78)
    print(f"- Kích thước mê cung kiểm thử : {report['grid_size']}")
    print(f"- Hằng số tái lập ngẫu nhiên  : seed = {report['seed']}")
    print("-" * 78)

    print("\n[1] KẾT QUẢ CHI TIẾT CÁC TRƯỜNG HỢP ĐẶC BIỆT:")
    for r in report["results"]:
        if r["category"] == "special":
            status_tag = "PASS" if r["passed"] else "FAIL"
            print(
                f"  [{status_tag}] {r['id']} | {r['description']}\n"
                f"         found: A*={r['astar_found']}, BFS={r['bfs_found']} | "
                f"path_length: A*={r['astar_length']}, BFS={r['bfs_length']} | "
                f"visited: A*={r['astar_visited']}, BFS={r['bfs_visited']}"
            )

    print("\n[2] THỐNG KÊ NHÓM 50 MÊ CUNG NGẪU NHIÊN (20x20, SEED = 2026):")
    print(f"  - Tổng số mê cung ngẫu nhiên đã kiểm thử            : {rnd['total']}")
    print(f"  - Số trường hợp A* và BFS cùng tìm được đường       : {rnd['both_found']}")
    print(f"  - Số trường hợp cả hai cùng không tìm được đường    : {rnd['both_not_found']}")
    print(
        f"  - Số trường hợp tìm được đường có độ dài giống nhau : "
        f"{rnd['same_path_len_when_found']}/{rnd['both_found']}"
    )
    print(f"  - Số trường hợp thất bại                            : {len(rnd['failures'])}")

    # Thống kê hiệu năng số ô duyệt trung bình giữa A* và BFS trên các mê cung tìm thấy đường
    found_random = [r for r in report["results"] if r["category"] == "random" and r["astar_found"]]
    if found_random:
        avg_astar_vis = sum(r["astar_visited"] for r in found_random) / len(found_random)
        avg_bfs_vis = sum(r["bfs_visited"] for r in found_random) / len(found_random)
        print(
            f"  - Số ô duyệt trung bình (khi có đường)              : "
            f"A* = {avg_astar_vis:.1f} ô vs BFS = {avg_bfs_vis:.1f} ô"
        )

    print("\n[3] TỔNG HỢP TOÀN BỘ CHƯƠNG TRÌNH KIỂM THỬ (NGẪU NHIÊN + ĐẶC BIỆT):")
    print(f"  - Tổng số mê cung đã kiểm thử                       : {overall['total']}")
    print(f"     + Mê cung ngẫu nhiên 20x20 (seed={report['seed']})          : {rnd['total']}")
    print(f"     + Trường hợp biên đặc biệt 20x20                 : {spec['total']}")
    print(f"  - Số trường hợp A* và BFS cùng tìm được đường       : {overall['both_found']}")
    print(f"  - Số trường hợp không tìm được đường (cả hai khớp)  : {overall['both_not_found']}")
    print(
        f"  - Số trường hợp có độ dài đường đi giống nhau       : "
        f"{overall['same_path_len_when_found']}/{overall['both_found']} "
        f"(và {overall['same_path_len_all']}/{overall['total']} tính cả nhóm không có đường = 0)"
    )
    print(f"  - Số trường hợp thất bại                            : {len(overall['failures'])}")

    if overall["failures"]:
        print("\n[!] CHI TIẾT CÁC TRƯỜNG HỢP THẤT BẠI:")
        for fail in overall["failures"]:
            print(f"  - {fail['id']} ({fail['description']}): {'; '.join(fail['errors'])}")
    else:
        print("\n=> KẾT LUẬN: ĐẠT 100%! Thuật toán A* hoàn toàn đúng đắn và luôn tìm được đường đi ngắn nhất tối ưu giống BFS.")
    print("=" * 78)


class TestAstarOptimalityAgainstBFS(unittest.TestCase):
    """Tích hợp bộ kiểm thử vào unittest tiêu chuẩn của Python."""

    def test_50_seeded_random_mazes_20x20(self):
        for case in generate_seeded_random_cases():
            with self.subTest(case_id=case["id"], desc=case["description"]):
                evaluation = evaluate_single_case(case)
                self.assertTrue(evaluation["passed"], msg="; ".join(evaluation["errors"]))

    def test_special_edge_cases_20x20(self):
        for case in build_special_edge_cases():
            with self.subTest(case_id=case["id"], desc=case["description"]):
                evaluation = evaluate_single_case(case)
                self.assertTrue(evaluation["passed"], msg="; ".join(evaluation["errors"]))


if __name__ == "__main__":
    suite_report = run_verification_suite()
    print_verification_report(suite_report)
    sys.exit(0 if len(suite_report["overall_summary"]["failures"]) == 0 else 1)
