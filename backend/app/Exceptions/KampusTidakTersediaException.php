<?php

namespace App\Exceptions;

use RuntimeException;
use Throwable;

class KampusTidakTersediaException extends RuntimeException
{
    public function __construct(string $message = 'Layanan login kampus sedang tidak tersedia. Coba lagi nanti.', int $code = 0, ?Throwable $previous = null)
    {
        parent::__construct($message, $code, $previous);
    }
}

