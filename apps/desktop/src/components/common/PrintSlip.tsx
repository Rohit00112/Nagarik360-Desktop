import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { VisitorEntry } from '../../lib/types';
import { useStationConfig } from '../../context/StationConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { deriveFiscalYearBs } from '../../lib/nepaliDate';

interface PrintSlipProps {
  visitor: VisitorEntry | null;
}

export const PrintSlip: React.FC<PrintSlipProps> = ({ visitor }) => {
  const { stationConfig } = useStationConfig();
  const { language, formatNum } = useLanguage();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!visitor || !stationConfig.includeQr) {
      setQrDataUrl('');
      return;
    }
    const fy = visitor.fiscal_year_bs || deriveFiscalYearBs(visitor.arrival_date_bs);
    const code = visitor.registration_code || `SN-${visitor.sn}`;
    const qrParts = [
      'NAGARIK360-NP',
      `CODE:${code}`,
      `FY:${fy}`,
      `SN:${visitor.sn}`,
      `DATE:${visitor.arrival_date_bs}`,
      `DEPT:${visitor.concerned_department}`,
    ];
    if (visitor.qr_verification_tag) {
      qrParts.push(`VTAG:${visitor.qr_verification_tag}`);
    }
    const qrPayload = qrParts.join('|');

    QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: stationConfig.receiptFormat === 'thermal_80mm' ? 88 : 104,
      color: { dark: '#101332', light: '#ffffff' },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(''));
  }, [visitor, stationConfig.includeQr, stationConfig.receiptFormat]);

  if (!visitor) return null;

  const copies = stationConfig.receiptCopies === '2' ? [0, 1] : [0];
  const isThermal = stationConfig.receiptFormat === 'thermal_80mm';
  const fy = visitor.fiscal_year_bs || deriveFiscalYearBs(visitor.arrival_date_bs);
  const regCode = visitor.registration_code || `NP-${visitor.sn}`;

  return (
    <div id="nagarik360-print-slip" className="print-slip-only" aria-hidden="true">
      {copies.map((copyIdx) => {
        const copyLabel =
          copies.length > 1
            ? copyIdx === 0
              ? language === 'ne'
                ? 'सेवाग्राही मूल प्रति'
                : 'Citizen Original Copy'
              : language === 'ne'
              ? 'कार्यालय अभिलेख प्रति'
              : 'Office Record Copy'
            : language === 'ne'
            ? 'आधिकारिक प्रवेश तथा दर्ता रसिद'
            : 'Official Visitor Registration Slip';

        return (
          <div
            key={copyIdx}
            className={`bg-white text-black border border-zinc-400 ${
              isThermal ? 'w-[76mm] p-2.5 text-[10px]' : 'w-[138mm] p-4 text-xs'
            } mx-auto mb-4 page-break-inside-avoid`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-black">
              <div className="flex items-center gap-2.5">
                {stationConfig.includeSeal && (
                  <img src="/logo.png" alt="" className={isThermal ? 'w-9 h-9 object-contain' : 'w-12 h-12 object-contain'} />
                )}
                <div>
                  <div className="font-bold text-black leading-tight">नेपाल सरकार | नेपाल प्रहरी</div>
                  <div className={`${isThermal ? 'text-[11px]' : 'text-sm'} font-extrabold text-black leading-tight`}>
                    {stationConfig.stationName}
                  </div>
                  <div className="text-[10px] text-zinc-800">
                    {stationConfig.deskIdentifier} | सम्पर्क: {stationConfig.helpline}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-block px-1.5 py-0.5 border border-black font-bold text-[9px]">
                  {copyLabel}
                </span>
                <div className="font-mono font-bold text-[10px] mt-1">{regCode}</div>
              </div>
            </div>

            {/* Body Fields */}
            <div className={`grid ${isThermal ? 'grid-cols-1 gap-1' : 'grid-cols-2 gap-x-4 gap-y-1.5'} py-2.5 border-b border-zinc-400`}>
              <div>
                <span className="text-zinc-700">दर्ता क्र.सं. ( आ.व. {formatNum(fy)} ): </span>
                <strong className="font-bold">#{formatNum(visitor.sn)}</strong>
              </div>
              <div>
                <span className="text-zinc-700">आगमन मिति र समय: </span>
                <strong className="nepali-date">
                  {visitor.arrival_date_bs} ({visitor.arrival_time})
                </strong>
              </div>
              <div>
                <span className="text-zinc-700">सेवाग्राहीको नाम: </span>
                <strong>{visitor.visitor_name}</strong>
              </div>
              <div>
                <span className="text-zinc-700">सम्पर्क / ठेगाना: </span>
                <strong>
                  {visitor.mobile_number} ({visitor.address})
                </strong>
              </div>
              <div className={isThermal ? '' : 'col-span-2'}>
                <span className="text-zinc-700">सम्बन्धित शाखा र अधिकृत: </span>
                <strong>
                  {visitor.concerned_department} ({visitor.concerned_officer || '-'})
                </strong>
              </div>
              <div className={isThermal ? '' : 'col-span-2'}>
                <span className="text-zinc-700">कामको विवरण: </span>
                <span>{visitor.work_description}</span>
              </div>
              <div>
                <span className="text-zinc-700">हालको स्थिति: </span>
                <strong>{visitor.work_status}</strong>
              </div>
              {visitor.follow_up_date_bs && visitor.follow_up_date_bs !== '-' && (
                <div>
                  <span className="text-zinc-700">पुनः आउने मिति: </span>
                  <strong className="nepali-date">{visitor.follow_up_date_bs}</strong>
                </div>
              )}
            </div>

            {/* Footer + QR + Signature */}
            <div className="pt-2 flex items-end justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="pt-4 flex items-center justify-between gap-4 text-[10px]">
                  <div className="border-t border-zinc-700 pt-0.5">
                    दर्ता अधिकृत ({stationConfig.inChargeOfficer})
                  </div>
                  <div className="border-t border-zinc-700 pt-0.5">सम्बन्धित फाँट दस्तखत</div>
                </div>
                <p className="text-[9px] font-semibold text-zinc-800 pt-1">{stationConfig.receiptFooter}</p>
              </div>

              {stationConfig.includeQr && qrDataUrl && (
                <div className="shrink-0 border border-zinc-300 p-0.5 bg-white">
                  <img
                    src={qrDataUrl}
                    alt=""
                    className={isThermal ? 'w-[22mm] h-[22mm]' : 'w-[26mm] h-[26mm]'}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export function printVisitorSlipNow(): void {
  document.body.classList.add('printing-slip');
  window.setTimeout(() => {
    window.print();
    window.setTimeout(() => {
      document.body.classList.remove('printing-slip');
    }, 300);
  }, 80);
}
