/**
 * MAZE SOLVER - A* PATHFINDING VISUALIZER
 * Hỗ trợ tùy chỉnh kích thước mê cung (10x10, 20x20, 30x30, 40x40),
 * trực quan hóa và giải thích từng bước thực thi của thuật toán A* từ Backend Flask.
 */

const API_BASE_URL = "http://127.0.0.1:5000";
const DEFAULT_GRID_SIZE = 20;
const ALLOWED_GRID_SIZES = [10, 20, 30, 40];
const RANDOM_WALL_DENSITY = 0.28;

const CELL_TYPE = {
    EMPTY: 0,
    WALL: 1
};

const OVERLAY_TYPE = {
    NONE: "",
    OPEN: "open",
    CLOSED: "closed",
    CURRENT: "current",
    PATH: "path"
};

// Cấu hình tốc độ cơ sở (chuẩn tham chiếu cho lưới 20x20 = 400 ô)
const BASE_SPEED_PRESETS = {
    1: { label: "Rất chậm", baseDelayMs: 150 },
    2: { label: "Chậm", baseDelayMs: 85 },
    3: { label: "Trung bình", baseDelayMs: 45 },
    4: { label: "Nhanh", baseDelayMs: 18 },
    5: { label: "Rất nhanh", baseDelayMs: 6 }
};

const DEFAULT_ANALYSIS_NOTE =
    "Chạy thuật toán A* để theo dõi từng bước, hoặc nhấn vào một ô đã tìm kiếm trên lưới để xem chi tiết.";

// Trạng thái bản đồ mê cung phía Frontend
const state = {
    rows: DEFAULT_GRID_SIZE,
    cols: DEFAULT_GRID_SIZE,
    wallCount: 0,
    grid: [],                      // Ma trận rows x cols lưu CELL_TYPE.EMPTY (0) hoặc CELL_TYPE.WALL (1)
    overlays: [],                  // Ma trận rows x cols lưu trạng thái trực quan (OPEN, CLOSED, CURRENT, PATH)
    cells: [],                     // Tham chiếu phần tử DOM của rows x cols ô vuông
    paintedOverlayCoords: [],      // Danh sách các tọa độ [r, c] đang mang màu overlay để xóa/cập nhật O(k)
    start: { row: 0, col: 0 },
    end: { row: DEFAULT_GRID_SIZE - 1, col: DEFAULT_GRID_SIZE - 1 },
    mode: "wall",                  // "wall" | "start" | "end" | "inspect"
    speedLevel: 3,                 // Mức tốc độ (1 -> 5)
    hasSearchOverlay: false,
    editArmedDuringSearch: false,
    inspectedCell: null,           // Tọa độ { row, col } ô đang được nhấn xem chi tiết
    isMouseDown: false,
    dragWallValue: null,
    lastDragCell: null             // Ô cuối cùng khi kéo chuột vẽ tường (dùng nội suy đường liền mạch trên lưới 30x30, 40x40)
};

// Trạng thái tiến trình mô phỏng hoạt ảnh & dữ liệu lịch sử A*
const simulation = {
    status: "idle",                // "idle" | "fetching" | "running" | "paused" | "finished"
    phase: "search",               // "search" | "path"
    runId: 0,                      // Định danh lượt chạy để hủy an toàn các tiến trình cũ (kể cả khi đổi kích thước)
    timerId: null,                 // Đảm bảo chỉ có duy nhất 1 bộ hẹn giờ chạy tại một thời điểm
    steps: [],
    finalPath: [],
    stepIndex: 0,
    pathIndex: 0,
    visibleNodes: new Map(),
    result: null
};

// Tham chiếu các phần tử DOM
const dom = {
    mazeGrid: document.getElementById("maze-grid"),
    boardMessage: document.getElementById("board-message"),
    totalCellsBadge: document.getElementById("total-cells-badge"),
    gridSizeLabel: document.getElementById("grid-size-label"),
    toolbarTotalCells: document.getElementById("toolbar-total-cells"),
    coordStart: document.getElementById("coord-start"),
    coordEnd: document.getElementById("coord-end"),
    wallCount: document.getElementById("wall-count"),
    hoverCoord: document.getElementById("hover-coord"),

    sizeButtons: document.querySelectorAll(".size-btn"),
    modeButtons: document.querySelectorAll(".mode-btn"),
    btnRunAstar: document.getElementById("btn-run-astar"),
    btnPause: document.getElementById("btn-pause"),
    btnResume: document.getElementById("btn-resume"),
    btnResetSearch: document.getElementById("btn-reset-search"),
    btnRandomMaze: document.getElementById("btn-random-maze"),
    btnClearMaze: document.getElementById("btn-clear-maze"),
    btnValidateMaze: document.getElementById("btn-validate-maze"),

    speedSlider: document.getElementById("speed-slider"),
    speedValueLabel: document.getElementById("speed-value-label"),

    statStatusBox: document.getElementById("stat-status-box"),
    statStatus: document.getElementById("stat-status"),
    statVisited: document.getElementById("stat-visited"),
    statPathLength: document.getElementById("stat-path-length"),
    statExecTime: document.getElementById("stat-exec-time"),

    analysisSourceBadge: document.getElementById("analysis-source-badge"),
    analysisCoordLabel: document.getElementById("analysis-coord-label"),
    analysisCoord: document.getElementById("analysis-coord"),
    analysisParent: document.getElementById("analysis-parent"),
    analysisG: document.getElementById("analysis-g"),
    analysisH: document.getElementById("analysis-h"),
    analysisF: document.getElementById("analysis-f"),
    analysisFormula: document.getElementById("analysis-formula"),
    analysisStepNote: document.getElementById("analysis-step-note"),

    backendStatusPill: document.getElementById("backend-status-pill"),
    backendStatusText: document.getElementById("backend-status-text")
};

// Tạo cấu trúc cho thanh trạng thái để mọi thông báo có tiêu đề và phần mô tả riêng.
const boardMessageIcon = document.createElement("span");
boardMessageIcon.className = "board-message-icon";
boardMessageIcon.setAttribute("aria-hidden", "true");
const boardMessageCopy = document.createElement("span");
boardMessageCopy.className = "board-message-copy";
const boardMessageTitle = document.createElement("strong");
boardMessageTitle.className = "board-message-title";
const boardMessageDetail = document.createElement("span");
boardMessageDetail.className = "board-message-detail";
boardMessageCopy.append(boardMessageTitle, boardMessageDetail);
dom.boardMessage.replaceChildren(boardMessageIcon, boardMessageCopy);

/* ==========================================================================
   1. HÀM TIỆN ÍCH HIỂN THỊ TRẠNG THÁI, THỐNG KÊ & BẢNG PHÂN TÍCH A*
   ========================================================================== */

function nodeKey(row, col) {
    return `${row},${col}`;
}

function isInBounds(row, col) {
    return row >= 0 && row < state.rows && col >= 0 && col < state.cols;
}

function isStartCell(row, col) {
    return state.start.row === row && state.start.col === col;
}

function isEndCell(row, col) {
    return state.end.row === row && state.end.col === col;
}

function isInspectedCell(row, col) {
    return (
        state.inspectedCell !== null &&
        state.inspectedCell.row === row &&
        state.inspectedCell.col === col
    );
}

function formatParentDisplay(parentCoord, isStart) {
    if (Array.isArray(parentCoord) && parentCoord.length === 2) {
        return `(${parentCoord[0]}, ${parentCoord[1]})`;
    }
    return isStart ? "Gốc (Start)" : "Không có";
}

let pendingBoardStatusTitle = null;

function setBoardStatus(title, detail, variant = "ready", icon = "i") {
    pendingBoardStatusTitle = null;
    boardMessageTitle.textContent = title;
    boardMessageDetail.textContent = detail;
    boardMessageIcon.textContent = icon;
    dom.boardMessage.className = `board-message ${variant}`;
}

function showBoardMessage(message, type = "info") {
    const defaults = {
        info: { title: "Sẵn sàng tìm kiếm", variant: "ready", icon: "i" },
        notice: { title: "Đang xử lý", variant: "running", icon: "↻" },
        warning: { title: "Cần chú ý", variant: "warning", icon: "!" },
        success: { title: "Hoàn tất", variant: "success", icon: "✓" },
        error: { title: "Có lỗi", variant: "error", icon: "×" }
    };
    const fallback = defaults.info;
    const config = defaults[type] || fallback;
    const title = pendingBoardStatusTitle || config.title;
    pendingBoardStatusTitle = null;
    setBoardStatus(title, message, config.variant, config.icon);
}

function setAlgorithmStatus(statusText, bannerVariant = "") {
    dom.statStatus.textContent = statusText;
    dom.statStatusBox.className = bannerVariant
        ? `status-banner ${bannerVariant}`
        : "status-banner";

    const isPaused = /tạm dừng/i.test(statusText);
    const variant = isPaused
        ? "paused"
        : bannerVariant === "success"
          ? "success"
          : bannerVariant === "error"
            ? "error"
            : bannerVariant === "waiting"
              ? "running"
              : bannerVariant === "running"
                ? "running"
                : "ready";
    const title = isPaused
        ? "Đã tạm dừng"
        : variant === "success"
          ? "Đã tìm thấy đường đi ngắn nhất"
          : variant === "error"
            ? "Không thể chạy thuật toán"
            : variant === "running"
              ? "A* đang tìm đường…"
              : "Sẵn sàng tìm kiếm";
    const detail = isPaused
        ? "Nhấn “Tiếp tục” để chạy tiếp từ bước hiện tại."
        : variant === "running"
          ? "Đang phân tích các ô trong mê cung."
          : title;
    const icon = isPaused ? "Ⅱ" : variant === "success" ? "✓" : variant === "error" ? "×" : variant === "running" ? "↻" : "i";
    setBoardStatus(title, detail, variant, icon);
    pendingBoardStatusTitle = title;
}

function updateStatisticsDisplay({ visited = 0, pathLength = 0, execTimeMs = 0 }) {
    dom.statVisited.textContent = String(visited);
    dom.statPathLength.textContent = String(pathLength);
    dom.statExecTime.textContent = Number(execTimeMs).toFixed(2);
}

function resetStatistics(statusText = "Sẵn sàng") {
    setAlgorithmStatus(statusText, "");
    updateStatisticsDisplay({ visited: 0, pathLength: 0, execTimeMs: 0 });
}

function resetAnalysisPanel() {
    dom.analysisSourceBadge.textContent = "Chưa có dữ liệu";
    dom.analysisSourceBadge.className = "analysis-badge";
    dom.analysisCoordLabel.textContent = "Tọa độ ô đang xét";
    dom.analysisCoord.textContent = "(--, --)";
    dom.analysisParent.textContent = "--";
    dom.analysisG.textContent = "--";
    dom.analysisH.textContent = "--";
    dom.analysisF.textContent = "--";
    dom.analysisFormula.textContent = "f(n) = g(n) + h(n)";
    dom.analysisStepNote.textContent = DEFAULT_ANALYSIS_NOTE;
}

function updateAnalysisPanelFromStep(step, stepNumber, totalSteps) {
    if (!step || !Array.isArray(step.current)) {
        return;
    }

    const [r, c] = step.current;
    const isStart = isStartCell(r, c);

    dom.analysisSourceBadge.textContent = `Bước ${stepNumber}/${totalSteps}`;
    dom.analysisSourceBadge.className = "analysis-badge live";
    dom.analysisCoordLabel.textContent = "Tọa độ ô đang xét";
    dom.analysisCoord.textContent = `(${r}, ${c})`;
    dom.analysisParent.textContent = formatParentDisplay(step.parent, isStart);
    dom.analysisG.textContent = String(step.g);
    dom.analysisH.textContent = String(step.h);
    dom.analysisF.textContent = String(step.f);
    dom.analysisFormula.textContent = `f(${r}, ${c}) = ${step.g} + ${step.h} = ${step.f}`;

    if (isEndCell(r, c)) {
        dom.analysisStepNote.textContent =
            `Ô đích (${r}, ${c}) được lấy ra xét với g(n) = ${step.g} bước thực tế từ Start, h(n) = ${step.h} và tổng chi phí tối ưu f(n) = ${step.f}.`;
    } else if (isStart) {
        dom.analysisStepNote.textContent =
            `Bắt đầu từ ô xuất phát Start (${r}, ${c}): chi phí đã đi g(n) = 0, khoảng cách Manhattan tới đích h(n) = ${step.h}, tổng f(n) = ${step.f}.`;
    } else {
        dom.analysisStepNote.textContent =
            `A* chọn xét ô (${r}, ${c}) từ Open List vì có f(n) = ${step.f} nhỏ nhất (đã đi g = ${step.g} bước từ Start, ước lượng còn h = ${step.h} bước tới End).`;
    }
}

function updateAnalysisPanelForInspectedNode(nodeInfo) {
    const [r, c] = nodeInfo.coord;
    const isStart = isStartCell(r, c);
    const isEnd = isEndCell(r, c);

    let roleText = "Đã duyệt (Closed List)";
    if (isStart && isEnd) {
        roleText = "Điểm Start trùng End";
    } else if (isStart) {
        roleText = "Điểm bắt đầu (Start)";
    } else if (isEnd && nodeInfo.group === "path") {
        roleText = "Điểm kết thúc (End - Đã tới đích)";
    } else if (nodeInfo.group === "path") {
        roleText = "Thuộc đường đi ngắn nhất (Path)";
    } else if (nodeInfo.group === "open") {
        roleText = "Đang chờ xét (Open List)";
    }

    dom.analysisSourceBadge.textContent = "Xem chi tiết ô";
    dom.analysisSourceBadge.className = "analysis-badge inspect";
    dom.analysisCoordLabel.textContent = "Tọa độ ô đang chọn";
    dom.analysisCoord.textContent = `(${r}, ${c})`;
    dom.analysisParent.textContent = formatParentDisplay(nodeInfo.parent, isStart);
    dom.analysisG.textContent = String(nodeInfo.g);
    dom.analysisH.textContent = String(nodeInfo.h);
    dom.analysisF.textContent = String(nodeInfo.f);
    dom.analysisFormula.textContent = `f(${r}, ${c}) = ${nodeInfo.g} + ${nodeInfo.h} = ${nodeInfo.f}`;

    const stepDetail =
        nodeInfo.stepEvaluated !== null
            ? `được xét ở bước thứ ${nodeInfo.stepEvaluated}`
            : "nằm trong tập biên chờ xét (Open List)";
    dom.analysisStepNote.textContent =
        `Ô (${r}, ${c}) [${roleText}] ${stepDetail}: chi phí từ Start là g(n) = ${nodeInfo.g}, khoảng cách Manhattan tới End là h(n) = ${nodeInfo.h}, tổng f(n) = ${nodeInfo.f}.`;
}

function syncControlButtons() {
    const isBusyOrPaused =
        simulation.status === "fetching" ||
        simulation.status === "running" ||
        simulation.status === "paused";

    dom.btnRunAstar.disabled = isBusyOrPaused;
    dom.btnPause.disabled = simulation.status !== "running";
    dom.btnResume.disabled = simulation.status !== "paused";
    dom.btnResetSearch.disabled = simulation.status === "fetching";
}

function updateGridSummary() {
    const totalCells = state.rows * state.cols;
    dom.totalCellsBadge.textContent = `Tổng: ${totalCells} ô`;
    dom.gridSizeLabel.textContent = `${state.rows} × ${state.cols}`;
    dom.toolbarTotalCells.textContent = String(totalCells);
    dom.coordStart.textContent = `(${state.start.row}, ${state.start.col})`;
    dom.coordEnd.textContent = `(${state.end.row}, ${state.end.col})`;
    dom.wallCount.textContent = String(state.wallCount);
}

/* ==========================================================================
   2. TỐI ƯU KHỞI TẠO & CẬP NHẬT LƯỚI MÊ CUNG ĐỘNG (10x10 -> 40x40)
   ========================================================================== */

function computeCellClassName(row, col) {
    let baseClass = "maze-cell cell-empty";

    if (isStartCell(row, col)) {
        baseClass = "maze-cell cell-start";
    } else if (isEndCell(row, col)) {
        baseClass = "maze-cell cell-end";
    } else if (state.grid[row][col] === CELL_TYPE.WALL) {
        baseClass = "maze-cell cell-wall";
    } else {
        const overlay = state.overlays[row][col];
        if (overlay === OVERLAY_TYPE.PATH) {
            baseClass = "maze-cell cell-path";
        } else if (overlay === OVERLAY_TYPE.CURRENT) {
            baseClass = "maze-cell cell-closed cell-current";
        } else if (overlay === OVERLAY_TYPE.CLOSED) {
            baseClass = "maze-cell cell-closed";
        } else if (overlay === OVERLAY_TYPE.OPEN) {
            baseClass = "maze-cell cell-open";
        }
    }

    if (isInspectedCell(row, col)) {
        return `${baseClass} cell-inspected`;
    }
    return baseClass;
}

function renderCell(row, col) {
    if (!isInBounds(row, col)) return;
    const cellEl = state.cells[row][col];
    const nextClassName = computeCellClassName(row, col);

    if (cellEl.className !== nextClassName) {
        cellEl.className = nextClassName;
    }
}

function renderFullGrid() {
    for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
            renderCell(r, c);
        }
    }
    updateGridSummary();
}

function clearInspectedHighlight() {
    if (state.inspectedCell !== null) {
        const prev = state.inspectedCell;
        state.inspectedCell = null;
        renderCell(prev.row, prev.col);
    }
}

/**
 * Xóa nhanh chỉ những ô đã được tô màu overlay (O(k) thay vì quét lại toàn bộ 1600 ô)
 */
function clearOverlayMatrixAndRender() {
    const prevInspected = state.inspectedCell;
    state.inspectedCell = null;

    for (const [r, c] of state.paintedOverlayCoords) {
        if (isInBounds(r, c)) {
            state.overlays[r][c] = OVERLAY_TYPE.NONE;
            renderCell(r, c);
        }
    }

    if (prevInspected && isInBounds(prevInspected.row, prevInspected.col)) {
        renderCell(prevInspected.row, prevInspected.col);
    }

    state.paintedOverlayCoords = [];
    state.hasSearchOverlay = false;
    state.editArmedDuringSearch = false;
}

/**
 * Tạo cấu trúc dữ liệu và DOM cho lưới rows x cols bằng DocumentFragment (không gắn listener lẻ lên từng ô)
 */
function buildMazeGrid(rows, cols) {
    state.rows = rows;
    state.cols = cols;
    state.wallCount = 0;
    state.grid = [];
    state.overlays = [];
    state.cells = [];
    state.paintedOverlayCoords = [];
    state.hasSearchOverlay = false;
    state.editArmedDuringSearch = false;
    state.inspectedCell = null;
    state.start = { row: 0, col: 0 };
    state.end = { row: rows - 1, col: cols - 1 };

    dom.mazeGrid.style.setProperty("--grid-rows", String(rows));
    dom.mazeGrid.style.setProperty("--grid-cols", String(cols));
    dom.mazeGrid.dataset.size = String(Math.max(rows, cols));
    dom.mazeGrid.setAttribute("aria-label", `Lưới mê cung ${rows}x${cols}`);

    const fragment = document.createDocumentFragment();

    for (let r = 0; r < rows; r++) {
        const rowData = new Array(cols).fill(CELL_TYPE.EMPTY);
        const rowOverlays = new Array(cols).fill(OVERLAY_TYPE.NONE);
        const rowEls = new Array(cols);

        for (let c = 0; c < cols; c++) {
            const cell = document.createElement("div");
            cell.className = "maze-cell cell-empty";
            cell.dataset.row = String(r);
            cell.dataset.col = String(c);
            cell.setAttribute("role", "gridcell");

            rowEls[c] = cell;
            fragment.appendChild(cell);
        }

        state.grid.push(rowData);
        state.overlays.push(rowOverlays);
        state.cells.push(rowEls);
    }

    dom.mazeGrid.replaceChildren(fragment);
    renderCell(state.start.row, state.start.col);
    renderCell(state.end.row, state.end.col);
    updateGridSummary();
}

/**
 * Chuyển đổi kích thước mê cung (10x10, 20x20, 30x30, 40x40):
 * Hủy ngay hoạt ảnh cũ, tạo lại lưới sạch, đặt Start=(0,0), End=(rows-1, cols-1)
 */
function changeMazeSize(newSize) {
    const parsedSize = Number(newSize);
    if (!ALLOWED_GRID_SIZES.includes(parsedSize)) {
        return;
    }

    // Hủy mọi hoạt ảnh hoặc yêu cầu API đang chạy của lưới cũ
    clearSimulationTimer();
    simulation.runId += 1;
    simulation.status = "idle";
    simulation.phase = "search";
    simulation.steps = [];
    simulation.finalPath = [];
    simulation.stepIndex = 0;
    simulation.pathIndex = 0;
    simulation.visibleNodes.clear();
    simulation.result = null;
    state.isMouseDown = false;
    state.dragWallValue = null;
    state.lastDragCell = null;

    dom.sizeButtons.forEach((btn) => {
        const isSelected = Number(btn.dataset.size) === parsedSize;
        btn.classList.toggle("active", isSelected);
        btn.setAttribute("aria-pressed", String(isSelected));
    });

    buildMazeGrid(parsedSize, parsedSize);
    resetStatistics("Sẵn sàng");
    resetAnalysisPanel();
    updateSpeedControl();
    syncControlButtons();

    const totalCells = parsedSize * parsedSize;
    showBoardMessage(
        `Đã chuyển sang lưới mê cung ${parsedSize}×${parsedSize} (${totalCells} ô). Đặt Start tại (0, 0) và End tại (${parsedSize - 1}, ${parsedSize - 1}).`,
        "info"
    );
}

/* ==========================================================================
   3. BỘ ĐIỀU KHIỂN MÔ PHỎNG & TỐI ƯU NHỊP HOẠT ẢNH THEO SỐ LƯỢNG Ô
   ========================================================================== */

/**
 * Tự động điều chỉnh thời gian trễ và số bước mỗi nhịp phù hợp với tổng số ô của lưới
 * để lưới 10x10 dễ quan sát và lưới 30x30, 40x40 vẫn phát mượt mà.
 */
function getAdaptiveTimingConfig() {
    const level = state.speedLevel;
    const preset = BASE_SPEED_PRESETS[level] || BASE_SPEED_PRESETS[3];
    const totalCells = state.rows * state.cols;

    let scaleFactor = 1.0;
    let stepsPerTick = 1;

    if (totalCells <= 100) {
        // 10x10 (100 ô): chậm hơn nhẹ để dễ quan sát từng bước
        scaleFactor = 1.3;
    } else if (totalCells <= 400) {
        // 20x20 (400 ô): tốc độ chuẩn mặc định
        scaleFactor = 1.0;
    } else if (totalCells <= 900) {
        // 30x30 (900 ô)
        scaleFactor = 0.55;
        if (level === 5) stepsPerTick = 2;
    } else {
        // 40x40 (1600 ô)
        scaleFactor = 0.34;
        if (level === 4) stepsPerTick = 2;
        if (level === 5) stepsPerTick = 4;
    }

    const delayMs = Math.max(4, Math.round(preset.baseDelayMs * scaleFactor));
    return {
        label: preset.label,
        delayMs,
        stepsPerTick
    };
}

function clearSimulationTimer() {
    if (simulation.timerId !== null) {
        clearTimeout(simulation.timerId);
        simulation.timerId = null;
    }
}

function abortAndClearSearchState() {
    clearSimulationTimer();
    simulation.runId += 1;
    simulation.status = "idle";
    simulation.phase = "search";
    simulation.steps = [];
    simulation.finalPath = [];
    simulation.stepIndex = 0;
    simulation.pathIndex = 0;
    simulation.visibleNodes.clear();
    simulation.result = null;

    clearOverlayMatrixAndRender();
    resetStatistics("Sẵn sàng");
    resetAnalysisPanel();
    syncControlButtons();
}

function resetSearchVisualization() {
    abortAndClearSearchState();
    showBoardMessage(
        "Đã làm mới kết quả tìm kiếm và bảng phân tích A*. Tường, điểm Start và End được giữ nguyên.",
        "info"
    );
}

function recordVisibleStepHistory(step, stepNumber) {
    if (Array.isArray(step.current) && step.current.length === 2) {
        const [cr, cc] = step.current;
        simulation.visibleNodes.set(nodeKey(cr, cc), {
            coord: [cr, cc],
            g: step.g,
            h: step.h,
            f: step.f,
            parent: step.parent !== undefined ? step.parent : null,
            group: "closed",
            stepEvaluated: stepNumber
        });
    }

    if (Array.isArray(step.open_details)) {
        for (const item of step.open_details) {
            if (item && Array.isArray(item.coord) && item.coord.length === 2) {
                const [or, oc] = item.coord;
                const existing = simulation.visibleNodes.get(nodeKey(or, oc));
                simulation.visibleNodes.set(nodeKey(or, oc), {
                    coord: [or, oc],
                    g: item.g,
                    h: item.h,
                    f: item.f,
                    parent: item.parent !== undefined ? item.parent : null,
                    group: "open",
                    stepEvaluated: existing ? existing.stepEvaluated : null
                });
            }
        }
    }
}

/**
 * Cập nhật bước tìm kiếm tối ưu: chỉ cập nhật các ô thực sự nằm trong Open/Closed của bước đó
 */
function renderSearchStepVisual(step, stepNumber, totalSteps) {
    clearInspectedHighlight();

    // Đặt lại các ô có overlay ở khung hình trước về trạng thái trống trong bộ đệm
    const prevCoords = state.paintedOverlayCoords;
    for (const [r, c] of prevCoords) {
        if (isInBounds(r, c)) {
            state.overlays[r][c] = OVERLAY_TYPE.NONE;
        }
    }

    const nextCoords = [];

    if (Array.isArray(step.open)) {
        for (const [r, c] of step.open) {
            if (isInBounds(r, c)) {
                state.overlays[r][c] = OVERLAY_TYPE.OPEN;
                nextCoords.push([r, c]);
            }
        }
    }

    if (Array.isArray(step.closed)) {
        for (const [r, c] of step.closed) {
            if (isInBounds(r, c)) {
                state.overlays[r][c] = OVERLAY_TYPE.CLOSED;
                nextCoords.push([r, c]);
            }
        }
    }

    if (Array.isArray(step.current) && step.current.length === 2) {
        const [cr, cc] = step.current;
        if (isInBounds(cr, cc)) {
            state.overlays[cr][cc] = OVERLAY_TYPE.CURRENT;
            nextCoords.push([cr, cc]);
        }
    }

    // Chỉ gọi renderCell trên tập hợp các ô cũ và mới (renderCell tiếp tục lọc những ô thực sự đổi className)
    for (const [r, c] of prevCoords) {
        renderCell(r, c);
    }
    for (const [r, c] of nextCoords) {
        renderCell(r, c);
    }

    state.paintedOverlayCoords = nextCoords;
    state.hasSearchOverlay = true;

    updateAnalysisPanelFromStep(step, stepNumber, totalSteps);

    const currentVisited = Array.isArray(step.closed) ? step.closed.length : stepNumber;
    dom.statVisited.textContent = String(currentVisited);

    if (Array.isArray(step.current)) {
        setBoardStatus(
            "A* \u0111ang t\u00ecm \u0111\u01b0\u1eddng\u2026",
            `\u0110ang x\u00e9t \u00f4 (${step.current[0]}, ${step.current[1]}) \u00b7 b\u01b0\u1edbc ${stepNumber}/${totalSteps} \u00b7 f(n) = ${step.f}`,
            "running",
            "\u21bb"
        );
    }
}

function clearCurrentHighlightOnClosed() {
    for (const [r, c] of state.paintedOverlayCoords) {
        if (isInBounds(r, c) && state.overlays[r][c] === OVERLAY_TYPE.CURRENT) {
            state.overlays[r][c] = OVERLAY_TYPE.CLOSED;
            renderCell(r, c);
        }
    }
}

function markNodeAsPathInHistory(row, col) {
    const info = simulation.visibleNodes.get(nodeKey(row, col));
    if (info) {
        info.group = "path";
    }
}

function finalizeSimulationFound() {
    clearSimulationTimer();
    simulation.status = "finished";
    syncControlButtons();

    for (const [pr, pc] of simulation.finalPath) {
        markNodeAsPathInHistory(pr, pc);
    }

    const res = simulation.result;
    setAlgorithmStatus("Đã tìm thấy đường đi", "success");
    updateStatisticsDisplay({
        visited: res.visited,
        pathLength: res.path_length,
        execTimeMs: res.execution_time_ms
    });

    if (res.path_length === 0 && res.path && res.path.length === 1) {
        showBoardMessage(
            `Điểm Start trùng điểm End tại (${res.path[0][0]}, ${res.path[0][1]}): Độ dài = 0 bước, Đã duyệt = ${res.visited} ô.`,
            "success"
        );
    } else {
        showBoardMessage(
            `Tìm thấy đường đi ngắn nhất (${res.path_length} bước, đã duyệt ${res.visited} ô)! Nhấn vào bất kỳ ô màu nào trên lưới để xem thông số g(n), h(n), f(n).`,
            "success"
        );
    }
}

function finalizeSimulationNotFound() {
    clearSimulationTimer();
    simulation.status = "finished";
    syncControlButtons();

    const res = simulation.result;
    setAlgorithmStatus("Kh\u00f4ng t\u00ecm th\u1ea5y \u0111\u01b0\u1eddng \u0111i", "error");
    updateStatisticsDisplay({
        visited: res.visited,
        pathLength: 0,
        execTimeMs: res.execution_time_ms
    });
    setBoardStatus(
        "Kh\u00f4ng t\u00ecm th\u1ea5y \u0111\u01b0\u1eddng \u0111i",
        `M\u00ea cung kh\u00f4ng c\u00f3 l\u1ed1i n\u1ed1i Start v\u1edbi End \u00b7 \u0111\u00e3 duy\u1ec7t ${res.visited} \u00f4 c\u00f3 th\u1ec3 ti\u1ebfp c\u1eadn.`,
        "no-path",
        "!"
    );
}

function scheduleNextSimulationTick(runId, customDelayMs = null) {
    clearSimulationTimer();
    const { delayMs } = getAdaptiveTimingConfig();
    const effectiveDelay = customDelayMs !== null ? customDelayMs : delayMs;

    simulation.timerId = setTimeout(() => {
        simulation.timerId = null;
        executeSimulationTick(runId);
    }, effectiveDelay);
}

function executeSimulationTick(runId) {
    if (runId !== simulation.runId || simulation.status !== "running") {
        return;
    }

    const { stepsPerTick } = getAdaptiveTimingConfig();

    // Pha 1: Phát các bước tìm kiếm trong mảng steps
    if (simulation.phase === "search") {
        if (simulation.stepIndex < simulation.steps.length) {
            let stepToRender = null;
            let stepNumToRender = simulation.stepIndex;

            const batchCount = Math.min(stepsPerTick, simulation.steps.length - simulation.stepIndex);
            for (let i = 0; i < batchCount; i++) {
                const stepObj = simulation.steps[simulation.stepIndex];
                simulation.stepIndex += 1;
                recordVisibleStepHistory(stepObj, simulation.stepIndex);
                stepToRender = stepObj;
                stepNumToRender = simulation.stepIndex;
            }

            if (stepToRender) {
                renderSearchStepVisual(stepToRender, stepNumToRender, simulation.steps.length);
            }
            scheduleNextSimulationTick(runId);
            return;
        }

        clearCurrentHighlightOnClosed();

        if (simulation.result && simulation.result.found) {
            simulation.phase = "path";
            simulation.pathIndex = 0;
            setAlgorithmStatus("Đang dựng đường đi ngắn nhất...", "running");
            scheduleNextSimulationTick(runId);
        } else {
            finalizeSimulationNotFound();
        }
        return;
    }

    // Pha 2: Vẽ đường đi ngắn nhất (màu tím) từ Start đến End
    if (simulation.phase === "path") {
        let drawnInThisTick = 0;

        while (simulation.pathIndex < simulation.finalPath.length) {
            const [pr, pc] = simulation.finalPath[simulation.pathIndex];
            simulation.pathIndex += 1;
            markNodeAsPathInHistory(pr, pc);

            if (isStartCell(pr, pc) || isEndCell(pr, pc)) {
                continue;
            }

            if (isInBounds(pr, pc)) {
                state.overlays[pr][pc] = OVERLAY_TYPE.PATH;
                state.paintedOverlayCoords.push([pr, pc]);
                state.hasSearchOverlay = true;
                renderCell(pr, pc);
                drawnInThisTick += 1;
                setBoardStatus(
                    "A* \u0111ang t\u00f4 \u0111\u01b0\u1eddng \u0111i\u2026",
                    `\u0110ang t\u00f4 ${simulation.pathIndex}/${simulation.finalPath.length} \u00f4 v\u00e0o l\u1ed1i \u0111i ng\u1eafn nh\u1ea5t.`,
                    "running",
                    "\u21bb"
                );

                if (drawnInThisTick >= stepsPerTick) {
                    scheduleNextSimulationTick(runId);
                    return;
                }
            }
        }

        finalizeSimulationFound();
    }
}

async function startAstarVisualization() {
    if (
        simulation.status === "fetching" ||
        simulation.status === "running" ||
        simulation.status === "paused"
    ) {
        return;
    }

    abortAndClearSearchState();

    const currentRunId = simulation.runId;
    const expectedRows = state.rows;
    const expectedCols = state.cols;
    const payload = buildMazePayload();

    simulation.status = "fetching";
    syncControlButtons();
    setAlgorithmStatus("Đang gửi yêu cầu tới Backend...", "waiting");
    showBoardMessage(
        `Đang gửi dữ liệu mê cung ${expectedRows}×${expectedCols} đến API POST /api/solve...`,
        "notice"
    );

    try {
        const response = await fetch(`${API_BASE_URL}/api/solve`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        let data = null;
        try {
            data = await response.json();
        } catch {
            data = null;
        }

        // Bỏ qua ngay nếu người dùng đã thay đổi kích thước hoặc sửa mê cung trong lúc chờ API
        if (
            currentRunId !== simulation.runId ||
            state.rows !== expectedRows ||
            state.cols !== expectedCols
        ) {
            return;
        }

        setBackendConnectionStatus(true);

        if (!response.ok || !data || data.success === false) {
            simulation.status = "idle";
            syncControlButtons();
            setAlgorithmStatus("Lỗi dữ liệu đầu vào", "error");
            const errMsg =
                (data && data.message) || `Yêu cầu không hợp lệ (HTTP ${response.status}).`;
            showBoardMessage(`Không thể chạy thuật toán A*: ${errMsg}`, "error");
            return;
        }

        const steps = Array.isArray(data.steps) ? data.steps : [];
        const lastStepPath =
            steps.length > 0 && Array.isArray(steps[steps.length - 1].path)
                ? steps[steps.length - 1].path
                : [];
        const finalPath = Array.isArray(data.path) && data.path.length > 0 ? data.path : lastStepPath;

        simulation.result = {
            found: Boolean(data.found),
            path: finalPath,
            visited: Number(data.visited) || 0,
            path_length: Number(data.path_length) || 0,
            execution_time_ms: Number(data.execution_time_ms) || 0,
            node_details: data.node_details || {}
        };
        simulation.steps = steps;
        simulation.finalPath = finalPath;
        simulation.stepIndex = 0;
        simulation.pathIndex = 0;
        simulation.phase = "search";
        simulation.status = "running";
        state.editArmedDuringSearch = false;

        updateStatisticsDisplay({
            visited: 0,
            pathLength: 0,
            execTimeMs: simulation.result.execution_time_ms
        });
        setAlgorithmStatus("Đang mô phỏng tìm đường...", "running");
        syncControlButtons();

        executeSimulationTick(currentRunId);
    } catch {
        if (currentRunId !== simulation.runId) {
            return;
        }
        setBackendConnectionStatus(false);
        simulation.status = "idle";
        syncControlButtons();
        setAlgorithmStatus("Mất kết nối Backend", "error");
        showBoardMessage(
            `Không thể kết nối tới API ${API_BASE_URL}/api/solve. Vui lòng kiểm tra Flask server đang chạy.`,
            "error"
        );
    }
}

function pauseSimulation() {
    if (simulation.status !== "running") {
        return;
    }

    clearSimulationTimer();
    simulation.status = "paused";
    setAlgorithmStatus("Đã tạm dừng", "waiting");
    syncControlButtons();

    showBoardMessage(
        `Đã tạm dừng tại bước ${simulation.stepIndex}/${simulation.steps.length}. Nhấn vào các ô màu để xem g, h, f hoặc nhấn "Tiếp tục".`,
        "warning"
    );
}

function resumeSimulation() {
    if (simulation.status !== "paused") {
        return;
    }

    clearInspectedHighlight();
    simulation.status = "running";
    setAlgorithmStatus(
        simulation.phase === "path" ? "Đang dựng đường đi ngắn nhất..." : "Đang mô phỏng tìm đường...",
        "running"
    );
    syncControlButtons();

    showBoardMessage(
        `Tiếp tục mô phỏng từ bước ${simulation.stepIndex}/${simulation.steps.length}...`,
        "notice"
    );
    scheduleNextSimulationTick(simulation.runId, 0);
}

/* ==========================================================================
   4. TRA CỨU Ô ĐÃ DUYỆT & CHỈNH SỬA MÊ CUNG MƯỢT TRÊN LƯỚI LỚN
   ========================================================================== */

function inspectCellSearchHistory(row, col) {
    const key = nodeKey(row, col);
    let nodeInfo = simulation.visibleNodes.get(key) || null;

    if (
        !nodeInfo &&
        simulation.status === "finished" &&
        simulation.result &&
        simulation.result.node_details &&
        simulation.result.node_details[key]
    ) {
        const raw = simulation.result.node_details[key];
        nodeInfo = {
            coord: raw.coord,
            g: raw.g,
            h: raw.h,
            f: raw.f,
            parent: raw.parent !== undefined ? raw.parent : null,
            group: raw.group || "closed",
            stepEvaluated: null
        };
    }

    const prevInspected = state.inspectedCell;
    state.inspectedCell = { row, col };
    if (prevInspected && isInBounds(prevInspected.row, prevInspected.col)) {
        renderCell(prevInspected.row, prevInspected.col);
    }
    renderCell(row, col);

    if (nodeInfo) {
        updateAnalysisPanelForInspectedNode(nodeInfo);
        showBoardMessage(
            `Đang xem ô (${row}, ${col}): g(n) = ${nodeInfo.g}, h(n) = ${nodeInfo.h}, f(n) = ${nodeInfo.f}. (Trạng thái mê cung được giữ nguyên).`,
            "info"
        );
        return true;
    }

    dom.analysisSourceBadge.textContent = "Xem chi tiết ô";
    dom.analysisSourceBadge.className = "analysis-badge";
    dom.analysisCoordLabel.textContent = "Tọa độ ô đang chọn";
    dom.analysisCoord.textContent = `(${row}, ${col})`;
    dom.analysisParent.textContent = "--";
    dom.analysisG.textContent = "--";
    dom.analysisH.textContent = "--";
    dom.analysisF.textContent = "--";
    dom.analysisFormula.textContent = "f(n) = g(n) + h(n)";

    if (state.grid[row][col] === CELL_TYPE.WALL) {
        dom.analysisStepNote.textContent =
            `Ô (${row}, ${col}) là Tường (chướng ngại vật) nên thuật toán A* không đưa vào danh sách xét.`;
        showBoardMessage(`Ô (${row}, ${col}) là Tường — không có dữ liệu g, h, f.`, "info");
    } else if (!state.hasSearchOverlay) {
        dom.analysisStepNote.textContent =
            `Chưa có dữ liệu lịch sử tìm kiếm cho ô (${row}, ${col}). Hãy nhấn "Chạy thuật toán A*" trước.`;
        showBoardMessage(`Hãy nhấn "Chạy thuật toán A*" để tạo dữ liệu tìm kiếm trước khi tra cứu ô.`, "info");
    } else {
        dom.analysisStepNote.textContent =
            `Ô (${row}, ${col}) chưa được thuật toán A* mở rộng tới tính đến thời điểm hiện tại.`;
        showBoardMessage(`Ô (${row}, ${col}) chưa được thuật toán A* duyệt tới.`, "info");
    }
    return false;
}

function ensureCleanBoardBeforeEdit() {
    if (simulation.status !== "idle" || state.hasSearchOverlay) {
        abortAndClearSearchState();
    }
}

function applyWallValue(row, col, targetValue, notifyOnProtected = true) {
    if (!isInBounds(row, col)) return false;

    if (isStartCell(row, col) || isEndCell(row, col)) {
        if (notifyOnProtected) {
            showBoardMessage(
                "Không thể biến điểm Bắt đầu (Start) hoặc điểm Kết thúc (End) thành tường!",
                "warning"
            );
        }
        return false;
    }

    if (state.grid[row][col] === targetValue) {
        return false;
    }

    ensureCleanBoardBeforeEdit();
    state.grid[row][col] = targetValue;
    state.wallCount += targetValue === CELL_TYPE.WALL ? 1 : -1;
    renderCell(row, col);
    updateGridSummary();
    return true;
}

function setBackendConnectionStatus(isOnline) {
    dom.backendStatusPill.classList.toggle("online", isOnline);
    dom.backendStatusPill.classList.toggle("offline", !isOnline);
    dom.backendStatusText.textContent = isOnline
        ? "Backend: Đang hoạt động"
        : "Backend: Mất kết nối";
}

async function checkBackendHealth() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/health`, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        setBackendConnectionStatus(data.status === "ok");
    } catch {
        setBackendConnectionStatus(false);
    }
}

function buildMazePayload() {
    return {
        maze: state.grid.map((row) => row.slice()),
        start: [state.start.row, state.start.col],
        end: [state.end.row, state.end.col]
    };
}

function updateSpeedControl() {
    state.speedLevel = Number(dom.speedSlider.value);
    const config = getAdaptiveTimingConfig();
    dom.speedValueLabel.textContent = `${config.label} (${config.delayMs} ms)`;
}

function chooseMode(mode) {
    state.mode = mode;
    dom.modeButtons.forEach((button) => {
        const active = button.dataset.mode === mode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });

    const messages = {
        wall: "Nhấn hoặc kéo chuột trên lưới để vẽ hoặc xóa tường.",
        start: "Chọn một ô trống trên lưới để đặt điểm Start.",
        end: "Chọn một ô trống trên lưới để đặt điểm End.",
        inspect: "Chọn một ô để xem trạng thái và các giá trị g, h, f."
    };
    showBoardMessage(messages[mode] || messages.wall, "info");
}

function getCellFromEvent(event) {
    const cell = event.target.closest(".maze-cell");
    if (!cell || !dom.mazeGrid.contains(cell)) return null;
    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    return isInBounds(row, col) ? { row, col } : null;
}

function handleCellAction(row, col) {
    if (state.mode === "inspect") {
        inspectCellSearchHistory(row, col);
        return;
    }

    if (state.mode === "wall") {
        const nextValue =
            state.grid[row][col] === CELL_TYPE.EMPTY ? CELL_TYPE.WALL : CELL_TYPE.EMPTY;
        applyWallValue(row, col, nextValue);
        return;
    }

    if (state.grid[row][col] === CELL_TYPE.WALL) {
        showBoardMessage("Start và End phải được đặt trên ô trống.", "warning");
        return;
    }

    const nextPosition = { row, col };
    if (state.mode === "start") {
        const previous = state.start;
        ensureCleanBoardBeforeEdit();
        state.start = nextPosition;
        renderCell(previous.row, previous.col);
        renderCell(row, col);
        updateGridSummary();
        resetAnalysisPanel();
        showBoardMessage(`Đã đặt Start tại (${row}, ${col}).`, "info");
    } else if (state.mode === "end") {
        const previous = state.end;
        ensureCleanBoardBeforeEdit();
        state.end = nextPosition;
        renderCell(previous.row, previous.col);
        renderCell(row, col);
        updateGridSummary();
        resetAnalysisPanel();
        showBoardMessage(`Đã đặt End tại (${row}, ${col}).`, "info");
    }
}

function handleGridPointerDown(event) {
    if (event.button !== 0) return;
    const cell = getCellFromEvent(event);
    if (!cell) return;

    event.preventDefault();
    if (state.mode !== "wall") {
        handleCellAction(cell.row, cell.col);
        return;
    }

    state.isMouseDown = true;
    state.dragWallValue =
        state.grid[cell.row][cell.col] === CELL_TYPE.EMPTY ? CELL_TYPE.WALL : CELL_TYPE.EMPTY;
    state.lastDragCell = nodeKey(cell.row, cell.col);
    applyWallValue(cell.row, cell.col, state.dragWallValue);
}

function handleGridPointerMove(event) {
    const cell = getCellFromEvent(event);
    if (!cell) {
        dom.hoverCoord.textContent = "(--, --)";
        return;
    }
    dom.hoverCoord.textContent = `(${cell.row}, ${cell.col})`;

    if (!state.isMouseDown || state.mode !== "wall") return;
    const key = nodeKey(cell.row, cell.col);
    if (state.lastDragCell === key) return;
    state.lastDragCell = key;
    applyWallValue(cell.row, cell.col, state.dragWallValue);
}

function stopGridPointer() {
    state.isMouseDown = false;
    state.dragWallValue = null;
    state.lastDragCell = null;
}

function createRandomMaze() {
    abortAndClearSearchState();
    state.wallCount = 0;
    for (let row = 0; row < state.rows; row++) {
        for (let col = 0; col < state.cols; col++) {
            const protectedCell = isStartCell(row, col) || isEndCell(row, col);
            state.grid[row][col] =
                !protectedCell && Math.random() < RANDOM_WALL_DENSITY
                    ? CELL_TYPE.WALL
                    : CELL_TYPE.EMPTY;
            if (state.grid[row][col] === CELL_TYPE.WALL) state.wallCount += 1;
        }
    }
    renderFullGrid();
    showBoardMessage("Đã tạo mê cung ngẫu nhiên. Nhấn Chạy thuật toán A* để tìm đường.", "info");
}

function clearMaze() {
    abortAndClearSearchState();
    state.grid.forEach((row) => row.fill(CELL_TYPE.EMPTY));
    state.wallCount = 0;
    renderFullGrid();
    showBoardMessage("Đã xóa toàn bộ tường; Start và End được giữ nguyên.", "info");
}

async function validateMazeWithBackend() {
    const payload = buildMazePayload();
    showBoardMessage("Đang kiểm tra dữ liệu mê cung với Backend...", "notice");
    try {
        const response = await fetch(`${API_BASE_URL}/api/maze/validate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        setBackendConnectionStatus(true);
        if (!response.ok || data.success === false) {
            showBoardMessage(data.message || `Dữ liệu không hợp lệ (HTTP ${response.status}).`, "error");
            return;
        }
        showBoardMessage(
            `Dữ liệu hợp lệ: lưới ${data.rows}×${data.cols}, có ${data.wall_count} ô tường.`,
            "success"
        );
    } catch {
        setBackendConnectionStatus(false);
        showBoardMessage("Không kết nối được Backend để kiểm tra mê cung.", "error");
    }
}

dom.sizeButtons.forEach((button) => {
    button.addEventListener("click", () => changeMazeSize(button.dataset.size));
});

dom.modeButtons.forEach((button) => {
    button.addEventListener("click", () => chooseMode(button.dataset.mode));
});

dom.btnRunAstar.addEventListener("click", startAstarVisualization);
dom.btnPause.addEventListener("click", pauseSimulation);
dom.btnResume.addEventListener("click", resumeSimulation);
dom.btnResetSearch.addEventListener("click", resetSearchVisualization);
dom.btnRandomMaze.addEventListener("click", createRandomMaze);
dom.btnClearMaze.addEventListener("click", clearMaze);
dom.btnValidateMaze.addEventListener("click", validateMazeWithBackend);
dom.speedSlider.addEventListener("input", updateSpeedControl);

dom.mazeGrid.addEventListener("pointerdown", handleGridPointerDown);
dom.mazeGrid.addEventListener("pointermove", handleGridPointerMove);
dom.mazeGrid.addEventListener("pointerover", handleGridPointerMove);
document.addEventListener("pointerup", stopGridPointer);
window.addEventListener("blur", stopGridPointer);
dom.mazeGrid.addEventListener("contextmenu", (event) => event.preventDefault());
dom.backendStatusPill.addEventListener("click", checkBackendHealth);

buildMazeGrid(DEFAULT_GRID_SIZE, DEFAULT_GRID_SIZE);
updateSpeedControl();
resetStatistics();
resetAnalysisPanel();
syncControlButtons();
checkBackendHealth();
