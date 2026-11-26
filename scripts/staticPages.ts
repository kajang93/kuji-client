// 결제대행사 심사 로봇·검색엔진처럼 자바스크립트를 실행하지 않는 방문자도 사업자 정보·약관·환불 정책·상품을 읽을 수 있도록
// 빌드할 때 첫 화면 HTML에 정적 안내를 넣고, 앱과 같은 약관 원문으로 정적 약관 페이지를 만든다.
// 앱이 뜨면 #root 안의 정적 안내는 React 화면으로 바뀐다.
import type { Plugin } from 'vite';
import { POLICY_OPERATOR, POLICY_SECTIONS, POLICY_TITLES, POLICY_UPDATED_AT, type PolicyKind, type PolicySection } from '../src/constants/policies';

const SITE = 'https://kujishop.shop';

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Product = { title: string; price: number; remaining: number; status: string };

const operatorRows = (): Array<[string, string]> => [
  ['상호', POLICY_OPERATOR.businessName],
  ['서비스명', POLICY_OPERATOR.serviceName],
  ['대표자', POLICY_OPERATOR.representativeName],
  ['사업자등록번호', POLICY_OPERATOR.businessNumber],
  ['통신판매업 신고번호', POLICY_OPERATOR.salesRegistrationNumber || POLICY_OPERATOR.salesRegistrationStatus],
  ['사업장 주소', POLICY_OPERATOR.businessAddress || '확인 중'],
  ['고객센터', POLICY_OPERATOR.customerPhone],
  ['이메일', POLICY_OPERATOR.email],
  ['개인정보 보호책임자', POLICY_OPERATOR.privacyOfficer],
];

const footerHtml = () => `<footer class="biz" id="사업자정보">
  <nav><a href="/terms.html">이용약관</a> · <a href="/privacy.html"><b>개인정보처리방침</b></a> · <a href="/refund.html">취소·환불·청약철회 정책</a></nav>
  <dl>${operatorRows().map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
</footer>`;

const sectionHtml = (section: PolicySection) => `<section>
  <h2>${esc(section.title)}</h2>
  ${(section.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('\n  ')}
  ${section.bullets ? `<ul>${section.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
  ${section.table ? `<table><thead><tr>${section.table.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${section.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
</section>`;

const pageStyle = `body{margin:0;background:#f5f7fb;color:#1a2238;font:15px/1.7 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
main{max-width:820px;margin:0 auto;padding:28px 18px 48px}h1{font-size:24px;margin:8px 0 4px}h2{font-size:18px;margin:28px 0 8px}
a{color:#1d4ed8}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #d6dbe6;padding:6px 8px;text-align:left;vertical-align:top}
.biz{border-top:1px solid #d6dbe6;margin-top:40px;padding-top:16px;font-size:13px;color:#4a5570}.biz dl{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px;margin:10px 0 0}.biz dt{font-weight:600}.biz dd{margin:0}`;

const policyPage = (title: string, sections: readonly PolicySection[], intro = '') => `<!doctype html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | 오시쿠지</title><meta name="description" content="${esc(`${title} - ${POLICY_OPERATOR.serviceName} (${POLICY_OPERATOR.businessName})`)}">
<style>${pageStyle}</style></head><body><main>
<p><a href="/">← 오시쿠지 홈</a></p>
<h1>${esc(title)}</h1><p>시행일 ${esc(POLICY_UPDATED_AT)}</p>${intro}
${sections.map(sectionHtml).join('\n')}
${footerHtml()}
</main></body></html>`;

async function fetchProducts(): Promise<Product[]> {
  // CI 빌드에서 운영 API의 판매 상품을 읽어 정적 목록에 넣는다. 실패해도 빌드는 계속한다.
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`${SITE}/api/kuji`, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return [];
    const boards = await response.json() as Array<{ title?: string; pricePerDraw?: number; remainCount?: number; status?: string; previewOnly?: boolean }>;
    return boards.filter(b => !b.previewOnly && b.title && b.pricePerDraw)
      .map(b => ({ title: b.title!, price: b.pricePerDraw!, remaining: b.remainCount || 0, status: b.status || '' }))
      .slice(0, 30);
  } catch {
    return [];
  }
}

const landingHtml = (products: Product[]) => `<div class="seo">
<style>.seo{max-width:820px;margin:0 auto;padding:24px 18px;color:#eef3ff;font:15px/1.7 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}.seo a{color:#bfe0ff}.seo table{border-collapse:collapse;width:100%}.seo th,.seo td{border:1px solid #4a6bb3;padding:6px 8px;text-align:left}.seo .biz{color:#d4defa;border-color:#4a6bb3}.seo .biz dl{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px}.seo .biz dd{margin:0}</style>
<h1>오시쿠지 (推しクジ) - 꽝 없는 온라인 쿠지</h1>
<p>오시쿠지는 애니메이션·캐릭터 굿즈를 등급(A상~F상, 라스트상)별로 구성한 쿠지 판을 온라인으로 판매하는 서비스입니다.
티켓 1장을 구매하면 해당 판의 등급 중 하나의 <b>실물 상품이 반드시 지급</b>되며(미당첨·꽝 없음), 등급별 최초 수량·잔여 수량과 현재 확률을 상품 화면에 실시간으로 공개합니다.
당첨 상품은 보관함에 모았다가 <b>실물 택배로 배송</b>하며, 현금 환전이나 재판매 기능은 제공하지 않습니다.</p>
<h2>판매 상품</h2>
${products.length ? `<table><thead><tr><th>상품명</th><th>티켓 1장 가격</th><th>남은 티켓</th><th>상태</th></tr></thead><tbody>${products.map(p => `<tr><td>${esc(p.title)}</td><td>${p.price.toLocaleString('ko-KR')}원</td><td>${p.remaining.toLocaleString('ko-KR')}장</td><td>${p.status === 'ACTIVE' ? '판매 중' : '판매 준비'}</td></tr>`).join('')}</tbody></table>`
  : '<p>상품별 티켓 가격(1장당 원화 가격)과 등급별 구성·잔여 수량은 각 상품 상세 화면에 표시됩니다.</p>'}
<h2>구매·배송·환불 안내</h2>
<p>결제는 신용·체크카드로 하며, 결제 후 바로 티켓을 개봉해 결과를 확인합니다. 당첨 상품은 판매자가 택배로 발송합니다.
취소·청약철회·하자 처리는 <a href="/refund.html">취소·환불·청약철회 정책</a>을 따릅니다.</p>
${footerHtml()}
</div>`;

export function staticPages(): Plugin {
  let products: Product[] = [];
  return {
    name: 'oshikuji-static-pages',
    apply: 'build',
    async buildStart() {
      products = await fetchProducts();
    },
    transformIndexHtml(html) {
      return html.replace('<html lang="en">', '<html lang="ko">')
        .replace('<div id="root"></div>', `<div id="root">${landingHtml(products)}</div>`);
    },
    generateBundle() {
      const kinds: Array<[string, PolicyKind]> = [['terms.html', 'terms'], ['privacy.html', 'privacy']];
      for (const [fileName, kind] of kinds) {
        this.emitFile({ type: 'asset', fileName, source: policyPage(POLICY_TITLES[kind], POLICY_SECTIONS[kind]) });
      }
      // 환불 정책: 이용약관 중 구매·추첨과 취소·청약철회 조항을 그대로 모은다.
      const refundSections = POLICY_SECTIONS.terms.filter(s => /구매·추첨|취소·청약철회/.test(s.title));
      this.emitFile({ type: 'asset', fileName: 'refund.html', source: policyPage('취소·환불·청약철회 정책', refundSections,
        `<p>아래 내용은 <a href="/terms.html">오시쿠지 이용약관</a>의 해당 조항과 같습니다. 문의 ${esc(POLICY_OPERATOR.customerPhone)} / ${esc(POLICY_OPERATOR.email)}</p>`) });
    },
  };
}
