/*
 * sys-inventory-order: Chrome's PDF viewer showing the app's purchase order (PDFV).
 * The PDF is the app's real output (assets/pdf/PO-20261101-002.pdf) and the page is Chrome's own viewer showing it,
 * captured at the size of this browser's page area (tools/snapshots/sys-inventory-order/capture.js → js/po-pdf.js).
 * The spots mark where the parts of the purchase order are, for the pointer and the frames.
 */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const P = window.PO_PDF;
  window.PDFV = {
    data: P,
    show() {
      $('#pvImg').src = P.img;
      $('#pvSpots').innerHTML = Object.entries(P.spots).map(([k, [x, y, w, h]]) => `<div class="pv-spot" data-spot="${k}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`).join('');
    },
    spot(k) { return $(`#pvSpots [data-spot="${k}"]`); },
  };
})();
