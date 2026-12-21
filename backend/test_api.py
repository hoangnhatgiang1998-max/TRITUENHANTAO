import json
import sys
from urllib.request import Request, urlopen
from urllib.error import HTTPError

# Hiển thị tiếng Việt đúng trong Terminal của VS Code
sys.stdout.reconfigure(encoding="utf-8")

maze = [[0 for _ in range(10)] for _ in range(10)]

cases = [
    (
        "TH2 - Điểm đầu trùng điểm đích",
        "/api/solve",
        {"maze": maze, "start": [5, 5], "end": [5, 5]},
    ),
    (
        "TH6 - Tọa độ ngoài mê cung",
        "/api/maze/validate",
        {"maze": maze, "start": [-1, 0], "end": [9, 9]},
    ),
]

for name, path, data in cases:
    request = Request(
        "http://127.0.0.1:5000" + path,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request) as response:
            status = response.status
            result = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        status = error.code
        result = json.loads(error.read().decode("utf-8"))

    print("\n" + "=" * 50)
    print(name)
    print("-" * 50)

    if result.get("success"):
        print(
            f"Thông báo: Tìm thấy đường đi, "
            f"độ dài {result.get('path_length')} bước."
        )
    else:
        print(f"Thông báo: {result.get('message')}")