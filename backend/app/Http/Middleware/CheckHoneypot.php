<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckHoneypot
{
    /**
     * Handle an incoming request.
     *
     * Memeriksa field tersembunyi honeypot untuk mendeteksi bot otomatis.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $honeypotFields = [
            'hp_field',
            'secondary_contact',
            'jawaban.hp_field',
            'jawaban.secondary_contact',
        ];

        foreach ($honeypotFields as $field) {
            $value = $request->input($field);
            if (! is_null($value) && trim((string) $value) !== '') {
                return response()->json([
                    'success' => false,
                    'message' => 'Spam bot terdeteksi.',
                ], 422);
            }
        }

        return $next($request);
    }
}

