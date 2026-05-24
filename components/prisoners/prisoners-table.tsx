import { formatCurrency } from "@/lib/cases";
import {
  getPrisonerFinancialStatus,
  getPrisonerRemainingAmount,
  getPrisonerStatusTone,
} from "@/lib/prisoners";
import { PrisonerRecord } from "@/types/prisoner";
import DataTable, { ColumnDef } from "@/components/shared/data-table";
import MobileListCard from "@/components/shared/mobile-list-card";
import EmptyState from "@/components/feedback/empty-state";
import { normalizeArabicEncoding } from "@/lib/encoding";
import ContextMenu from "@/components/shared/context-menu";


interface PrisonersTableProps {
  prisoners: PrisonerRecord[];
  attachmentCounts?: Record<number, number>;
  onEdit: (prisoner: PrisonerRecord) => void;
  onDelete: (id: number) => void;
}

function Actions({
  item,
  onEdit,
  onDelete,
}: {
  item: PrisonerRecord;
  onEdit: (prisoner: PrisonerRecord) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onEdit(item)}
        className="rounded-xl bg-sky-500/15 px-3 py-2 text-sm font-bold text-sky-300 transition hover:bg-sky-500/25"
      >
        تعديل
      </button>
      <button
        type="button"
        onClick={() => onDelete(item.id)}
        className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm font-bold text-rose-300 transition hover:bg-rose-500/25"
      >
        حذف
      </button>
    </div>
  );
}

const columns: ColumnDef[] = [
  { key: "name", label: "الاسم", align: "right" },
  { key: "prisonerNumber", label: "رقم السجين", align: "right" },
  { key: "prisonName", label: "اسم السجن", align: "right" },
  { key: "prisonCity", label: "المحافظة", align: "right" },
  { key: "authority", label: "الجهة المسؤولة", align: "right" },
  { key: "hospital", label: "المستشفى", align: "right" },
  { key: "diagnosis", label: "التشخيص", align: "right" },
  { key: "approvedAmount", label: "الاعتماد", align: "right" },
  { key: "usedAmount", label: "المصروف", align: "right" },
  { key: "remainingAmount", label: "المتبقي", align: "right" },
  { key: "status", label: "الحالة", align: "right" },
  { key: "actions", label: "إجراء", align: "right" },
];

export default function PrisonersTable({
  prisoners,
  attachmentCounts = {},
  onEdit,
  onDelete,
}: PrisonersTableProps) {
  if (!prisoners.length) {
    return (
      <EmptyState
        title="لا توجد سجلات سجناء"
        description="لا توجد سجلات سجناء مطابقة للبحث أو الفلترة الحالية."
      />
    );
  }

  return (
    <>
      <div className="grid gap-3 lg:hidden">
        {prisoners.map((item) => {
          const remaining = getPrisonerRemainingAmount(item);
          const status = getPrisonerFinancialStatus(item);
          const isOpenApproval = String(item.approvedType).includes("مفتوح");

          return (
            <MobileListCard
              key={item.id}
              leading={
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] text-[11px] font-black text-[var(--text-muted)]"
                  style={
                    item.profileImageUrl
                      ? {
                          backgroundImage: `url("${item.profileImageUrl}")`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }
                      : undefined
                  }
                >
                  {item.profileImageUrl ? "" : "س"}
                </div>
              }
              title={normalizeArabicEncoding(item.name)}
              subtitle={`${normalizeArabicEncoding(item.prisonName)} • ${normalizeArabicEncoding(item.hospital)}`}
              meta={`${normalizeArabicEncoding(item.prisonerNumber) || `#${item.id}`} • ${normalizeArabicEncoding(item.prisonCity) || "بدون مدينة"}`}
              statusBadge={
                <span
                  className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black ${getPrisonerStatusTone(
                    status,
                  )}`}
                >
                  {status}
                </span>
              }
              primaryAction={
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="rounded-xl bg-sky-500/15 px-2.5 py-1.5 text-[10px] font-black text-sky-300"
                >
                  تعديل
                </button>
              }
              details={
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <InfoCard label="الجهة" value={normalizeArabicEncoding(item.authority)} />
                    <InfoCard label="التشخيص" value={normalizeArabicEncoding(item.diagnosis)} />
                    <InfoCard
                      label="الاعتماد"
                      value={isOpenApproval ? "مفتوح" : formatCurrency(item.approvedAmount)}
                    />
                    <InfoCard label="المصروف" value={formatCurrency(item.usedAmount)} />
                    <InfoCard label="المتبقي" value={remaining === null ? "مفتوح" : formatCurrency(remaining)} />
                    <InfoCard label="المرفقات" value={String(attachmentCounts[item.id] ?? 0)} />
                  </div>

                  {item.treatmentReason ? (
                    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface)] px-3 py-3 text-xs text-[var(--text-muted)]">
                      سبب الخروج: <span className="font-bold text-[var(--text-primary)]">{normalizeArabicEncoding(item.treatmentReason)}</span>
                    </div>
                  ) : null}

                  <Actions item={item} onEdit={onEdit} onDelete={onDelete} />
                </>
              }
            />
          );
        })}
      </div>

      <DataTable columns={columns} minWidth="1380px">
        {prisoners.map((item) => {
          const remaining = getPrisonerRemainingAmount(item);
          const status = getPrisonerFinancialStatus(item);
          const isOpenApproval = String(item.approvedType).includes("مفتوح");

          return (
            <tr key={item.id} className="border-t border-[var(--border-color)] align-top transition-colors hover:bg-white/5">
              <td className="px-4 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] text-xs font-black text-[var(--text-muted)]"
                    style={
                      item.profileImageUrl
                        ? {
                            backgroundImage: `url("${item.profileImageUrl}")`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }
                        : undefined
                    }
                  >
                    {item.profileImageUrl ? "" : "صورة"}
                  </div>
                  <div>
                    <div className="font-black">{normalizeArabicEncoding(item.name)}</div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      أضيف في {new Date(item.createdAt).toLocaleDateString("ar-YE")}
                    </div>
                    <div className="mt-1 text-xs font-bold text-[var(--accent)]">
                      المرفقات: {attachmentCounts[item.id] ?? 0}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{normalizeArabicEncoding(item.prisonerNumber) || `#${item.id}`}</td>
              <td className="px-4 py-4 font-semibold">{normalizeArabicEncoding(item.prisonName)}</td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{normalizeArabicEncoding(item.prisonCity)}</td>
              <td className="px-4 py-4 text-[var(--text-muted)]">{normalizeArabicEncoding(item.authority)}</td>
              <td className="px-4 py-4">
                {normalizeArabicEncoding(item.hospital)}
                {item.referredToSanaa ? (
                  <div className="mt-1 text-xs font-bold text-amber-300">محول إلى صنعاء</div>
                ) : null}
              </td>
              <td className="px-4 py-4 text-[var(--text-muted)]">
                <div>{normalizeArabicEncoding(item.diagnosis)}</div>
                {item.treatmentReason ? (
                  <div className="mt-1 text-xs">سبب الخروج: {normalizeArabicEncoding(item.treatmentReason)}</div>
                ) : null}
              </td>
              <td className="px-4 py-4 font-semibold">
                {isOpenApproval ? "مفتوح" : formatCurrency(item.approvedAmount)}
              </td>
              <td className="px-4 py-4">{formatCurrency(item.usedAmount)}</td>
              <td className="px-4 py-4">
                {remaining === null ? "مفتوح" : formatCurrency(remaining)}
              </td>
              <td className="px-4 py-4">
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${getPrisonerStatusTone(
                    status,
                  )}`}
                >
                  {status}
                </span>
              </td>
              <td className="px-4 py-4 align-middle">
                <ContextMenu
                  align="left"
                  items={[
                    {
                      label: "تعديل",
                      onClick: () => onEdit(item),
                      icon: (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      ),
                    },
                    {
                      label: "حذف",
                      onClick: () => onDelete(item.id),
                      danger: true,
                      icon: (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      ),
                    },
                  ]}
                />
              </td>
            </tr>
          );
        })}
      </DataTable>
    </>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.05rem] border border-[var(--border-color)] bg-[var(--surface)] p-3">
      <p className="text-[11px] font-bold text-[var(--text-muted)]">{label}</p>
      <p className="mt-1 compact-clamp-2 text-sm font-black text-white">{value || "غير محدد"}</p>
    </div>
  );
}
