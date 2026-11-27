<?php

namespace App\Http\Controllers;

use App\Models\MoveOut;
use App\Models\RestorationItem;
use App\Settlement\SettlementCalculator;
use Dompdf\Dompdf;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MoveOutController extends Controller
{
    public function index()
    {
        $moveOuts = MoveOut::with('lease.room.property', 'lease.tenant', 'items')->orderByDesc('moves_out_on')->get();

        return view('move-outs.index', ['moveOuts' => $moveOuts]);
    }

    public function show(MoveOut $moveOut)
    {
        $moveOut->load('lease.room.property', 'lease.tenant', 'items');

        return view('move-outs.show', [
            'm' => $moveOut,
            's' => SettlementCalculator::for($moveOut),
            'parts' => config('settlement.parts'),
            'causes' => RestorationItem::CAUSES,
        ]);
    }

    public function storeItem(Request $request, MoveOut $moveOut)
    {
        $data = $request->validate([
            'part' => ['required', Rule::in(array_keys(config('settlement.parts')))],
            'detail' => ['required', 'string', 'max:100'],
            'cause' => ['required', Rule::in(array_keys(RestorationItem::CAUSES))],
            'cost' => ['required', 'integer', 'min:0'],
        ]);
        $moveOut->items()->create($data);

        return redirect()->route('move-outs.show', $moveOut)->with('status', '項目を追加しました');
    }

    /** 精算書（A4 の PDF。日本語フォントは使う文字だけを埋め込む） */
    public function pdf(MoveOut $moveOut)
    {
        $moveOut->load('lease.room.property', 'lease.tenant', 'items');
        $html = view('move-outs.pdf', [
            'm' => $moveOut,
            's' => SettlementCalculator::for($moveOut),
            'today' => config('settlement.today') ?? now()->toDateString(),
        ])->render();

        $pdf = new Dompdf([
            'fontDir' => storage_path('fonts'),
            'fontCache' => storage_path('fonts'),
            'chroot' => storage_path('fonts'),
            'isFontSubsettingEnabled' => true,
        ]);
        $pdf->loadHtml($html);
        $pdf->setPaper('A4');
        $pdf->render();

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="seisan-'.$moveOut->lease->code.'.pdf"',
        ]);
    }
}
