/** Three bars, in the line style of the kit's icons. */
export function UsageIcon({ size = 16 }: { readonly size?: number | string }) {
	return (
		<svg aria-hidden="true" fill="none" height={size} stroke="currentColor" strokeLinecap="round" strokeWidth={2} viewBox="0 0 24 24" width={size}>
			<path d="M5 20v-6M12 20V4M19 20V10" />
		</svg>
	);
}
