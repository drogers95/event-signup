<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('signups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('status', 20);
            $table->timestamp('promoted_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['event_id', 'status', 'id']);
        });

        DB::statement("ALTER TABLE signups ADD CONSTRAINT signups_status_check
            CHECK (status IN ('confirmed', 'waitlisted', 'cancelled'))");
        DB::statement("CREATE UNIQUE INDEX signups_active_email_unique
            ON signups (event_id, email) WHERE status <> 'cancelled'");
    }

    public function down(): void
    {
        Schema::dropIfExists('signups');
    }
};
