// Thông báo giữa các phần của trang (contract §5).
// - Chỉ thông báo đã đăng ký trong shell/events.json.
// - Thông báo KHÔNG mang dữ liệu: "giỏ hàng đã đổi" → bên nhận tự hỏi lại Cart API.
// - on() trả về hàm hủy đăng ký. Shell KHÔNG tự hủy hộ: remote phải gọi nó trong unmount()
//   (ca F7 kiểm đúng điều này với cart 1.5.0 / 1.5.1).

export function createBus({ registry, log }) {
  const listeners = new Map(); // tên → Set<{ fn, owner }>

  function known(name) {
    if (!registry[name]) throw new Error(`thông báo chưa đăng ký trong events.json: ${name}`);
  }

  return {
    on(name, fn, owner) {
      known(name);
      const rec = { fn, owner };
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(rec);
      return () => listeners.get(name)?.delete(rec);
    },

    emit(name, owner) {
      known(name);
      const targets = [...(listeners.get(name) ?? [])];
      log({ at: Date.now(), name, from: owner, to: targets.map((t) => t.owner), delivered: targets.length });
      for (const t of targets) {
        try {
          const out = t.fn();
          if (out && typeof out.catch === 'function') out.catch((err) => console.error(`[bus] ${name} → ${t.owner}`, err));
        } catch (err) {
          console.error(`[bus] ${name} → ${t.owner}`, err);
        }
      }
      return { delivered: targets.length };
    },

    count(name) {
      return listeners.get(name)?.size ?? 0;
    },
  };
}
