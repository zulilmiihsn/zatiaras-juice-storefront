// Memberi tahu .notched (styles/surfaces.css) tinggi garis sobek, supaya lubangnya tembus latar.
export function ticketNotch(lineY: (ticket: HTMLElement) => number) {
	return (ticket: HTMLElement) => {
		let frame = 0;
		// Kelompokkan perubahan ukuran anak tiket dan tulis posisi setelah siklus pengukuran.
		const observer = new ResizeObserver(() => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				if (!ticket.isConnected) return;
				const y = `${lineY(ticket)}px`;
				if (ticket.style.getPropertyValue('--notch-y') !== y)
					ticket.style.setProperty('--notch-y', y);
			});
		});
		for (const element of [ticket, ...ticket.children]) observer.observe(element);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	};
}
