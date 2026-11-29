<?php

return [
    'url' => env('KAMPUS_API_URL', null),
    'enabled' => (bool) env('KAMPUS_LOGIN_ENABLED', false),
    'local_fallback' => (bool) env('KAMPUS_LOCAL_FALLBACK', true),
    'timeout' => (int) env('KAMPUS_TIMEOUT', 10),

    'path_login' => '/api/v2/portal/login',
    'path_profil' => '/api/v2/profil',
    'path_logout' => '/api/v2/logout',

    'mapping' => [
        'token'   => ['data.token', 'token'],
        'id'      => ['data.id', 'id', 'data.username', 'username'],
        'nama'    => ['data.nama', 'nama', 'data.nama_lengkap', 'data.name', 'name'],
        'email'   => ['data.email', 'email'],
        'nim_nip' => ['data.username', 'username', 'data.nim', 'nim', 'data.nip', 'nip'],
    ],
];

