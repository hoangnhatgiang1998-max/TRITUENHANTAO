# MAZE SOLVER — A* Pathfinding Visualizer

Ứng dụng web mô phỏng và trực quan hóa từng bước thực thi của **thuật toán A\* (A-Star)** để tìm đường đi ngắn nhất trong mê cung 2 chiều. Dự án bao gồm Backend xử lý thuật toán bằng **Python (Flask)** và giao diện tương tác trực quan bằng **HTML, CSS, JavaScript thuần**.

---

## Tính năng nổi bật

- **Tùy chỉnh kích thước mê cung**: Hỗ trợ các kích thước lưới `10 × 10`, `20 × 20` (mặc định), `30 × 30` và `40 × 40`.
- **Thiết kế mê cung trực quan**:
  - Vẽ hoặc xóa tường bằng thao tác nhấn / kéo chuột mượt mà trên lưới.
  - Tự do thay đổi vị trí điểm bắt đầu (**Start**) và điểm đích (**End**).
  - Tạo mê cung ngẫu nhiên với mật độ tường hợp lý hoặc xóa nhanh toàn bộ mê cung.
- **Mô phỏng từng bước (Step-by-step Visualization)**:
  - Hiển thị trực quan bằng màu sắc cho **Tập mở (Open List)**, **Tập đóng (Closed List)**, ô đang xét và **Đường đi ngắn nhất (Shortest Path)**.
  - Hỗ trợ **Chạy**, **Tạm dừng**, **Tiếp tục**, **Làm mới kết quả tìm kiếm** và điều chỉnh **5 mức tốc độ mô phỏng** (*Rất chậm* → *Rất nhanh*).
- **Phân tích & giải thích chi tiết thuật toán A\***:
  - Hiển thị công thức và giá trị thực tế `g(n)`, `h(n)`, `f(n)` cùng tọa độ nút cha (`Parent`) ngay trong quá trình chạy.
  - Chế độ **Xem thông tin ô A\*** cho phép nhấn vào bất kỳ ô nào đã duyệt trên lưới để kiểm tra chi tiết chi phí của ô đó.
- **Thống kê thực thi**: Theo dõi trạng thái thuật toán, tổng số ô đã duyệt, độ dài đường đi ngắn nhất (số bước) và thời gian tính toán thực tế tại Backend (tính bằng `ms`).
- **Bộ kiểm thử tự động**: Kiểm chứng tính đúng đắn và tính tối ưu của thuật toán A\* thông qua đối chiếu trực tiếp với thuật toán chuẩn **BFS (Breadth-First Search)**.

---

## Cơ sở thuật toán A*

Thuật toán tìm kiếm đường đi trên lưới 2 chiều với 4 hướng di chuyển hợp lệ (**Lên, Xuống, Trái, Phải**), trong đó ô có giá trị `0` là ô trống và `1` là tường chắn.

Hàm đánh giá tại mỗi ô $n$:

$$f(n) = g(n) + h(n)$$

- **$g(n)$**: Chi phí đường đi thực tế từ điểm xuất phát **Start** đến ô $n$ (mỗi bước di chuyển có chi phí bằng `1`).
- **$h(n)$**: Chi phí ước lượng (Heuristic) từ ô $n$ đến điểm đích **End**, sử dụng **khoảng cách Manhattan**:
  $$h(n) = |r_n - r_{\text{end}}| + |c_n - c_{\text{end}}|$$
- **Quy tắc chọn nút**: Ở mỗi bước, thuật toán luôn chọn ô trong `Open List` có giá trị $f(n)$ nhỏ nhất. Nếu nhiều ô có cùng $f(n)$, thuật toán ưu tiên ô có $h(n)$ nhỏ hơn (gần đích hơn).

---

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| :--- | :--- |
| **Backend** | Python 3, Flask, Flask-CORS |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+) |
| **Kiểm thử** | Python `unittest`, đối chiếu chuẩn BFS, script kiểm thử REST API |

---

## Cấu trúc thư mục

```text
Maze-Solver/
├── backend/
│   ├── app.py                 # Khởi tạo Flask Server, cấu hình CORS và các REST API
│   ├── astar.py               # Cài đặt thuật toán A* và ghi nhận lịch sử từng bước duyệt
│   └── test_api.py            # Script kiểm thử các trường hợp biên của API Backend
├── frontend/
│   ├── index.html             # Giao diện chính của ứng dụng (Bảng điều khiển, Lưới, Thống kê)
│   ├── style.css              # Định dạng giao diện, bố cục và màu sắc trạng thái ô
│   └── script.js              # Xử lý tương tác lưới, gọi API và điều khiển hoạt ảnh mô phỏng
├── tests/
│   ├── __init__.py
│   ├── bfs_reference.py       # Cài đặt thuật toán BFS chuẩn độc lập để làm mốc đối chiếu
│   └── test_astar_vs_bfs.py   # Bộ kiểm thử tự động so sánh kết quả và độ tối ưu giữa A* và BFS
└── README.md                  # Tài liệu hướng dẫn dự án
```

---

## Hướng dẫn cài đặt và chạy dự án

### 1. Yêu cầu hệ thống
- **Python 3.8+** đã được cài đặt trên máy (khuyến nghị Python 3.10 trở lên).
- Trình duyệt web hiện đại (Chrome, Edge, Firefox, Safari).

### 2. Cài đặt thư viện
Mở Terminal / PowerShell tại thư mục gốc của dự án:

**Cách 1: Sử dụng môi trường ảo `.venv` (Khuyên dùng)**
```powershell
# Tạo môi trường ảo
python -m venv .venv

# Kích hoạt môi trường ảo (Windows PowerShell)
.\.venv\Scripts\Activate.ps1

# (Trên macOS / Linux dùng: source .venv/bin/activate)

# Cài đặt thư viện cần thiết
pip install flask flask-cors
```
> **Lưu ý trên Windows PowerShell:** Nếu gặp thông báo chặn thực thi script khi chạy `Activate.ps1`, hãy chạy lệnh sau rồi thử lại:
> ```powershell
> Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
> ```

**Cách 2: Cài đặt trực tiếp**
```powershell
pip install flask flask-cors
```

### 3. Khởi động Backend Server
Từ thư mục gốc dự án, chạy lệnh:

```powershell
python backend/app.py
```

Server Flask sẽ khởi chạy tại địa chỉ: `http://127.0.0.1:5000`.

### 4. Mở giao diện ứng dụng (Frontend)
Bạn có thể sử dụng **1 trong 2 cách** sau:

- **Cách A — Mở trực tiếp qua Flask (Đơn giản nhất):**
  Mở trình duyệt và truy cập `http://127.0.0.1:5000` (Flask đã được cấu hình phục vụ sẵn các file tĩnh trong thư mục `frontend/`).
- **Cách B — Mở qua VS Code Live Server:**
  Giữ nguyên terminal đang chạy `backend/app.py` ở cổng `5000`, sau đó mở `frontend/index.html` bằng tiện ích **Live Server** tại `http://127.0.0.1:5500` (CORS đã được cấu hình sẵn cho cổng `5500`).

---

## Tài liệu REST API

### 1. Kiểm tra trạng thái máy chủ
- **Endpoint**: `GET /api/health`
- **Response (`200 OK`)**:
  ```json
  {
    "status": "ok"
  }
  ```

### 2. Kiểm tra tính hợp lệ của dữ liệu mê cung
- **Endpoint**: `POST /api/maze/validate`
- **Request Body**:
  ```json
  {
    "maze": [
      [0, 1, 0],
      [0, 0, 0],
      [1, 1, 0]
    ],
    "start": [0, 0],
    "end": [2, 2]
  }
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "message": "Tiếp nhận và xác thực dữ liệu mê cung thành công.",
    "rows": 3,
    "cols": 3,
    "wall_count": 3
  }
  ```

### 3. Giải mê cung bằng thuật toán A*
- **Endpoint**: `POST /api/solve`
- **Request Body**: Tương tự `/api/maze/validate`.
- **Response (`200 OK`)**:
  ```json
  {
    "success": true,
    "rows": 3,
    "cols": 3,
    "found": true,
    "path": [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]],
    "path_length": 4,
    "visited": 5,
    "execution_time_ms": 0.125,
    "steps": [ ... ],
    "node_details": { ... }
  }
  ```

---

## Hướng dẫn chạy kiểm thử (Testing)

### 1. Kiểm thử thuật toán A* đối chiếu với BFS
Chạy trực tiếp để xem báo cáo chi tiết (gồm các kịch bản cố định và 50 mê cung ngẫu nhiên):
```powershell
python tests/test_astar_vs_bfs.py
```

Hoặc chạy thông qua `unittest` chuẩn của Python:
```powershell
python -m unittest discover -s tests -v
```

### 2. Kiểm thử API Backend
Đảm bảo server `python backend/app.py` đang chạy ở một cửa sổ terminal, sau đó mở terminal mới và chạy:
```powershell
python backend/test_api.py
```
