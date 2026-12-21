import os
import time
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from astar import solve_astar

FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")

# Cấu hình Flask-CORS cho phép Frontend tại Live Server (127.0.0.1:5500 / localhost:5500) giao tiếp với Backend
CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "http://127.0.0.1:5500",
                "http://localhost:5500",
                "http://127.0.0.1:5000",
                "http://localhost:5000",
            ],
            "methods": ["GET", "POST", "OPTIONS"],
            "allow_headers": ["Content-Type"],
        }
    },
)


def is_strict_int(value):
    """Kiểm tra giá trị là số nguyên thực sự (loại trừ kiểu boolean True/False trong Python)."""
    return isinstance(value, int) and not isinstance(value, bool)


def validate_coordinate(coord, field_name, rows, cols):
    """Kiểm tra định dạng và phạm vi tọa độ [row, col] trong mê cung."""
    if not isinstance(coord, list) or len(coord) != 2:
        return None, f"Trường '{field_name}' phải là mảng gồm 2 phần tử [row, col]."

    row, col = coord[0], coord[1]
    if not is_strict_int(row) or not is_strict_int(col):
        return None, f"Tọa độ '{field_name}' phải chứa các số nguyên hợp lệ."

    if row < 0 or row >= rows or col < 0 or col >= cols:
        return (
            None,
            f"Tọa độ '{field_name}' [{row}, {col}] nằm ngoài phạm vi mê cung ({rows}x{cols}).",
        )

    return (row, col), None


def parse_and_validate_maze_request(req, allow_same_start_end=False):
    """
    Đọc và kiểm tra tính hợp lệ của dữ liệu mê cung gửi từ client.
    Trả về (parsed_data, None) nếu hợp lệ, hoặc (None, (error_message, status_code)) nếu lỗi.
    """
    if not req.is_json:
        return None, ("Yêu cầu phải có Content-Type là application/json.", 400)

    data = req.get_json(silent=True)
    if not isinstance(data, dict):
        return None, ("Dữ liệu gửi lên không phải là đối tượng JSON hợp lệ.", 400)

    # 1. Kiểm tra đầy đủ các trường bắt buộc: maze, start, end
    required_fields = ("maze", "start", "end")
    missing_fields = [field for field in required_fields if field not in data or data[field] is None]
    if missing_fields:
        return None, (f"Thiếu trường dữ liệu bắt buộc: {', '.join(missing_fields)}.", 400)

    maze = data["maze"]

    # 2. Kiểm tra tính hợp lệ của ma trận mê cung và giá trị từng ô
    if not isinstance(maze, list) or len(maze) == 0:
        return None, ("Trường 'maze' phải là ma trận 2 chiều không rỗng.", 400)

    if not isinstance(maze[0], list) or len(maze[0]) == 0:
        return None, ("Các hàng trong 'maze' phải là mảng không rỗng.", 400)

    rows = len(maze)
    cols = len(maze[0])
    wall_count = 0

    for r, row in enumerate(maze):
        if not isinstance(row, list):
            return None, (f"Hàng thứ {r} trong 'maze' không phải là mảng hợp lệ.", 400)

        if len(row) != cols:
            return (
                None,
                (
                    f"Ma trận 'maze' không đồng đều: hàng {r} có {len(row)} cột, khác với {cols} cột của hàng đầu tiên.",
                    400,
                ),
            )

        for c, cell in enumerate(row):
            if not is_strict_int(cell) or cell not in (0, 1):
                return (
                    None,
                    (
                        f"Dữ liệu không hợp lệ tại ô ({r}, {c}): chỉ chấp nhận giá trị 0 (ô trống) hoặc 1 (tường).",
                        400,
                    ),
                )
            if cell == 1:
                wall_count += 1

    # 3. Kiểm tra tọa độ Start và End có hợp lệ và nằm trong mê cung hay không
    start_pos, start_err = validate_coordinate(data["start"], "start", rows, cols)
    if start_err:
        return None, (start_err, 400)

    end_pos, end_err = validate_coordinate(data["end"], "end", rows, cols)
    if end_err:
        return None, (end_err, 400)

    if not allow_same_start_end and start_pos == end_pos:
        return (
            None,
            ("Tọa độ điểm bắt đầu (start) và điểm kết thúc (end) không được trùng nhau.", 400),
        )

    # 4. Kiểm tra Start và End không được nằm trên tường
    start_r, start_c = start_pos
    end_r, end_c = end_pos

    if maze[start_r][start_c] == 1:
        return None, (f"Điểm bắt đầu start [{start_r}, {start_c}] không được nằm trên ô tường.", 400)

    if maze[end_r][end_c] == 1:
        return None, (f"Điểm kết thúc end [{end_r}, {end_c}] không được nằm trên ô tường.", 400)

    parsed = {
        "maze": maze,
        "start": start_pos,
        "end": end_pos,
        "rows": rows,
        "cols": cols,
        "wall_count": wall_count,
    }
    return parsed, None


@app.route("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({"status": "ok"})


@app.route("/api/maze/validate", methods=["POST"])
def validate_maze():
    parsed, err = parse_and_validate_maze_request(request, allow_same_start_end=False)
    if err:
        error_msg, status_code = err
        return jsonify({"success": False, "message": error_msg}), status_code

    return (
        jsonify(
            {
                "success": True,
                "message": "Tiếp nhận và xác thực dữ liệu mê cung thành công.",
                "rows": parsed["rows"],
                "cols": parsed["cols"],
                "wall_count": parsed["wall_count"],
            }
        ),
        200,
    )


@app.route("/api/solve", methods=["POST"])
def solve_maze():
    """
    API nhận mê cung từ Frontend, kiểm tra dữ liệu đầu vào,
    chạy thuật toán A* và trả kết quả tìm đường dưới dạng JSON.
    """
    parsed, err = parse_and_validate_maze_request(request, allow_same_start_end=True)
    if err:
        error_msg, status_code = err
        return jsonify({"success": False, "message": error_msg}), status_code

    start_time = time.perf_counter()
    result = solve_astar(parsed["maze"], parsed["start"], parsed["end"])
    execution_time_ms = round((time.perf_counter() - start_time) * 1000, 3)

    return (
        jsonify(
            {
                "success": True,
                "rows": parsed["rows"],
                "cols": parsed["cols"],
                "found": result["found"],
                "path": result["path"],
                "steps": result["steps"],
                "visited": result["visited"],
                "path_length": result["path_length"],
                "node_details": result.get("node_details", {}),
                "execution_time_ms": execution_time_ms,
            }
        ),
        200,
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
