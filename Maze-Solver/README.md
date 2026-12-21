# Maze Solver - Ứng dụng thuật giải A* tìm đường đi ngắn nhất trong mê cung

Bài tập lớn môn **Trí tuệ nhân tạo** xây dựng ứng dụng tìm đường đi ngắn nhất trong mê cung bằng thuật giải **A\*** theo kiến trúc Frontend – Backend.

## Công nghệ sử dụng

- **Frontend:** HTML, CSS, JavaScript thuần
- **Backend:** Python, Flask
- **Thuật toán:** Thuật giải tìm kiếm A* (Python)

## Cấu trúc thư mục

```text
Maze-Solver/
│
├── frontend/
│   ├── index.html        # Khung giao diện trang web
│   ├── style.css         # Định dạng giao diện (CSS)
│   └── script.js         # Xử lý sự kiện phía client và gọi API
│
├── backend/
│   ├── app.py            # Flask server cung cấp REST API
│   ├── astar.py          # Cài đặt thuật giải A*
│   └── requirements.txt  # Danh sách thư viện Python cần thiết
│
└── README.md             # Tài liệu hướng dẫn cài đặt và chạy dự án
```

## Yêu cầu hệ thống

- Python 3.8 trở lên
- Trình duyệt web hiện đại (Chrome, Edge, Firefox,...)

## Hướng dẫn cài đặt và chạy dự án

### Bước 1: Di chuyển vào thư mục Backend

```bash
cd Maze-Solver/backend
```

### Bước 2: Tạo và kích hoạt môi trường ảo (khuyến nghị)

- **Trên Windows (PowerShell):**
  ```powershell
  python -m venv venv
  .\venv\Scripts\Activate.ps1
  ```
- **Trên Windows (CMD):**
  ```cmd
  python -m venv venv
  venv\Scripts\activate
  ```
- **Trên macOS / Linux:**
  ```bash
  python3 -m venv venv
  source venv/bin/activate
  ```

### Bước 3: Cài đặt thư viện cần thiết

```bash
pip install -r requirements.txt
```

### Bước 4: Khởi chạy Backend (Flask Server)

```bash
python app.py
```

Sau khi chạy thành công, server sẽ lắng nghe tại địa chỉ `http://127.0.0.1:5000`.

### Bước 5: Kiểm tra hoạt động và mở giao diện

1. **Kiểm tra API Health Check:**
   Truy cập `http://127.0.0.1:5000/api/health` trên trình duyệt (hoặc dùng `curl`), kết quả trả về:
   ```json
   {
     "status": "ok"
   }
   ```
2. **Mở giao diện Frontend:**
   Truy cập trực tiếp `http://127.0.0.1:5000/` trên trình duyệt hoặc mở file `frontend/index.html`.
