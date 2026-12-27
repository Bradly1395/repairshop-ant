<script lang="ts">
	/** Printable work order / intake sheet. Wrapped in `.print-area` so only this prints. */
	import { t, tl } from '../i18n';
	import { money } from '../utils/costs';
	import { fmtDate } from '../utils/dates';
	import type { Customer, EquipmentListItem, RepairListItem, RepairPart } from '../types';

	let {
		repair,
		parts,
		customer,
		device,
		shopName = t('wo.shopName')
	}: {
		repair: RepairListItem;
		parts: RepairPart[];
		customer: Customer | null;
		device: EquipmentListItem | null;
		shopName?: string;
	} = $props();
</script>

<article class="print-area sheet">
	<header>
		<div>
			<div class="shop">{shopName}</div>
			<div class="muted">{t('wo.subtitle')}</div>
		</div>
		<div class="ticket">
			<div class="lbl">{t('common.ticket')}</div>
			<div class="no">{repair.ticket_number}</div>
			<div class="muted">{t('wo.opened', { date: fmtDate(repair.date_opened) })}</div>
		</div>
	</header>

	<section class="two">
		<div class="box">
			<h4>{t('common.customer')}</h4>
			<div class="strong">{customer?.full_name ?? repair.client_name}</div>
			{#if customer?.contact_person}<div>{t('wo.attn', { name: customer.contact_person })}</div>{/if}
			{#if customer?.address}<div class="pre">{customer.address}</div>{/if}
			<div>{[customer?.phone, customer?.email].filter(Boolean).join(' · ')}</div>
		</div>
		<div class="box">
			<h4>{t('common.device')}</h4>
			{#if device}
				<div class="strong">{device.type ? tl(device.type) + ' · ' : ''}{[device.make, device.model].filter(Boolean).join(' ')}</div>
				<div>{t('wo.sn', { sn: device.serial_number ?? '—' })}</div>
				<div>{[device.cpu, device.ram, device.drive].filter(Boolean).join(' · ')}</div>
				{#if device.condition_notes}<div class="muted">{t('wo.condition', { notes: device.condition_notes })}</div>{/if}
			{:else}<div class="muted">{t('wo.noDevice')}</div>{/if}
		</div>
	</section>

	<section class="grid4">
		<div><span class="lbl">{t('common.status')}</span>{repair.status ? tl(repair.status) : '—'}</div>
		<div><span class="lbl">{t('repair.receivedBy')}</span>{repair.received_by ?? '—'}</div>
		<div><span class="lbl">{t('repair.technician')}</span>{repair.repaired_by ?? '—'}</div>
		<div><span class="lbl">{t('wo.invoice')}</span>{repair.invoice_number ?? '—'}</div>
		<div class="span2"><span class="lbl">{t('repair.accessories')}</span>{repair.accessories_included ?? t('wo.none')}</div>
		<div><span class="lbl">{t('repair.dateRepaired')}</span>{fmtDate(repair.date_repaired)}</div>
		<div><span class="lbl">{t('repair.dateReturned')}</span>{fmtDate(repair.date_returned)}</div>
	</section>

	<section>
		<h4>{t('wo.complaint')}</h4>
		<p class="pre">{repair.initial_complaint ?? '—'}</p>
		{#if repair.diagnosis}<h4>{t('repair.diagnosis')}</h4><p class="pre">{repair.diagnosis}</p>{/if}
		{#if repair.repair_details}<h4>{t('wo.work')}</h4><p class="pre">{repair.repair_details}</p>{/if}
	</section>

	<section>
		<table>
			<thead><tr><th>{t('lines.part')}</th><th class="r">{t('lines.qty')}</th><th class="r">{t('wo.unit')}</th><th class="r">{t('common.total')}</th></tr></thead>
			<tbody>
				{#each parts as p (p.id)}
					<tr><td>{p.part_name}</td><td class="r">{p.quantity}</td><td class="r">{money(p.unit_price)}</td><td class="r">{money(p.total_price)}</td></tr>
				{:else}
					<tr><td colspan="4" class="muted">{t('wo.noParts')}</td></tr>
				{/each}
			</tbody>
			<tfoot>
				<tr><td colspan="3" class="r">{t('common.parts')}</td><td class="r">{money(repair.parts_cost)}</td></tr>
				<tr><td colspan="3" class="r">{t('common.labor')}</td><td class="r">{money(repair.labor_cost)}</td></tr>
				<tr class="grand"><td colspan="3" class="r">{t('common.total')}</td><td class="r">{money(repair.total_cost)}</td></tr>
			</tfoot>
		</table>
	</section>

	<section class="terms muted">
		{t('wo.terms')}
	</section>

	<section class="sign">
		<div><div class="line"></div>{t('wo.signDrop')}</div>
		<div><div class="line"></div>{t('wo.signPick')}</div>
	</section>
</article>

<style>
	.sheet {
		width: 760px;
		color: #000;
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	header {
		display: flex;
		justify-content: space-between;
		border-bottom: 2px solid #0f172a;
		padding-bottom: 10px;
	}
	.shop {
		font-size: 20px;
		font-weight: 700;
	}
	.ticket {
		text-align: right;
	}
	.no {
		font-family: var(--mono);
		font-size: 18px;
		font-weight: 700;
	}
	.lbl {
		display: block;
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #475569;
	}
	h4 {
		font-size: 10px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #475569;
		margin: 0 0 4px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.box {
		border: 1px solid #cbd5e1;
		border-radius: 4px;
		padding: 8px 10px;
	}
	.strong {
		font-weight: 700;
	}
	.pre {
		white-space: pre-wrap;
		margin: 0 0 8px;
	}
	.grid4 {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px 12px;
		border: 1px solid #cbd5e1;
		border-radius: 4px;
		padding: 8px 10px;
	}
	.span2 {
		grid-column: span 2;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		border-bottom: 1px solid #e2e8f0;
		padding: 4px 6px;
		text-align: left;
	}
	th {
		font-size: 10px;
		text-transform: uppercase;
		color: #475569;
		border-bottom: 1px solid #94a3b8;
	}
	.r {
		text-align: right;
	}
	tfoot td {
		border: none;
	}
	.grand td {
		font-weight: 700;
		font-size: 14px;
		border-top: 2px solid #0f172a;
	}
	.terms {
		font-size: 10.5px;
	}
	.sign {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 40px;
		margin-top: 18px;
		font-size: 11px;
		color: #475569;
	}
	.line {
		border-bottom: 1px solid #000;
		height: 28px;
		margin-bottom: 4px;
	}
</style>
