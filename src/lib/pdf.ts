export const A4_W = 794;
export const A4_H = 1123;

/**
 * A4 비율 DOM(794×1123)을 html2canvas(배율 2)로 캡처해 jsPDF 1장에 넣는다.
 * 폰트 로드(document.fonts.ready) 뒤 캡처해 한글 깨짐을 막는다.
 */
export async function renderSheetToPdf(el: HTMLElement, filename: string): Promise<void> {
  await Promise.all([
    document.fonts.load('400 14px Pretendard', '출고 원본'),
    document.fonts.load('500 14px Pretendard', '출고 원본'),
    document.fonts.load('600 14px Pretendard', '출고 원본'),
    document.fonts.load('700 14px Pretendard', '출고 원본'),
  ]);
  await document.fonts.ready;
  await Promise.all(Array.from(el.querySelectorAll('img')).map((i) => i.decode().catch(() => undefined)));

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    width: A4_W,
    height: A4_H,
    windowWidth: A4_W,
    windowHeight: A4_H,
    x: 0,
    y: 0,
    scrollX: 0,
    scrollY: 0,
    onclone: (doc) => {
      const wrap = doc.getElementById('pdf-sheet-wrap');
      if (wrap) {
        wrap.style.left = '0px';
        wrap.style.top = '0px';
      }
    },
  });
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  pdf.save(filename);
}
