<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 物件
        Schema::create('properties', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('address');
            $table->unsignedSmallInteger('built_year');
            $table->timestamps();
        });

        // 部屋
        Schema::create('rooms', function (Blueprint $table) {
            $table->id();
            $table->foreignId('property_id')->constrained();
            $table->string('number');
            $table->string('layout');
            $table->decimal('area', 5, 2);
            $table->timestamps();
        });

        // 入居者
        Schema::create('tenants', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('phone');
            $table->timestamps();
        });

        // 契約（家賃・共益費・敷金は円。日割りは「月の実日数」か「30 日」）
        Schema::create('leases', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->foreignId('room_id')->constrained();
            $table->foreignId('tenant_id')->constrained();
            $table->date('starts_on');
            $table->unsignedInteger('rent');
            $table->unsignedInteger('common_fee')->default(0);
            $table->unsignedInteger('deposit');
            $table->string('proration')->default('actual'); // actual | thirty
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('leases');
        Schema::dropIfExists('tenants');
        Schema::dropIfExists('rooms');
        Schema::dropIfExists('properties');
    }
};
