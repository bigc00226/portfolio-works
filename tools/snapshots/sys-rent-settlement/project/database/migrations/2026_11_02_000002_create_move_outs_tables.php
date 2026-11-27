<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 退去（退去日 = 明け渡しの日。家賃はこの日の分まで）
        Schema::create('move_outs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lease_id')->unique()->constrained();
            $table->date('moves_out_on');
            $table->date('inspected_on')->nullable(); // 立会いの日
            $table->timestamps();
        });

        // 原状回復の項目（部位ごとの工事費・税抜）
        Schema::create('restoration_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('move_out_id')->constrained()->cascadeOnDelete();
            $table->string('part');   // config/settlement.php の部位
            $table->string('detail'); // 場所と状態
            $table->string('cause');  // negligence（故意・過失）| wear（経年劣化・通常損耗）| agreement（特約）
            $table->unsignedInteger('cost');
            $table->date('installed_on')->nullable(); // 張り替えた日（なければ入居日から数える）
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('restoration_items');
        Schema::dropIfExists('move_outs');
    }
};
