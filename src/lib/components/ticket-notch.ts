// Memberi tahu .notched (styles/surfaces.css) tinggi garis sobek, supaya lubangnya tembus latar.
export function ticketNotch(lineY: (ticket: HTMLElement) => number) {
	return (ticket: HTMLElement) => {
		const observer = new ResizeObserver(() =>
			ticket.style.setProperty('--notch-y', `${lineY(ticket)}px`)
		);
		for (const element of [ticket, ...ticket.children]) observer.observe(element);
		return () => observer.disconnect();
	};
}
