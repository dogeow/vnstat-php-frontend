<?php
    function vnstat_data_empty()
    {
        return [
            'summary' => [],
            'hour' => [],
            'day' => [],
            'month' => [],
            'top' => [],
        ];
    }

    function vnstat_data_read_dump($iface, array $appConfig)
    {
        $dataDir = isset($appConfig['dataDir']) ? $appConfig['dataDir'] : '';
        if ($dataDir === '') {
            return [];
        }

        if ($dataDir[0] !== '/') {
            $dataDir = dirname(__DIR__).'/'.$dataDir;
        }

        $dumpFile = rtrim($dataDir, '/').'/vnstat_dump_'.$iface;
        if (is_file($dumpFile) && is_readable($dumpFile)) {
            return file($dumpFile) ?: [];
        }

        return [];
    }

    function vnstat_data_run_command($arguments, array $appConfig)
    {
        $vnstatBin = isset($appConfig['vnstatBin']) ? $appConfig['vnstatBin'] : '';
        if ($vnstatBin === '' || !is_executable($vnstatBin) || !function_exists('popen')) {
            return '';
        }

        $command = escapeshellarg($vnstatBin).' '.$arguments.' 2>/dev/null';
        $fd = popen($command, 'r');
        if (!is_resource($fd)) {
            return '';
        }

        $buffer = stream_get_contents($fd);
        return pclose($fd) === 0 && $buffer !== false ? trim($buffer) : '';
    }

    function vnstat_data_json_timestamp_from_parts(array $entry, $type, $legacy)
    {
        if (!isset($entry['date']) || !is_array($entry['date'])) {
            return 0;
        }

        $date = $entry['date'];
        $year = isset($date['year']) ? (int) $date['year'] : 0;
        $month = isset($date['month']) ? (int) $date['month'] : 1;
        $day = isset($date['day']) ? (int) $date['day'] : 1;

        if ($year <= 0 || $month <= 0 || $day <= 0 || !checkdate($month, $day, $year)) {
            return 0;
        }

        $hour = 0;
        $minute = 0;

        if ($type === 'hour') {
            if (isset($entry['time']) && is_array($entry['time'])) {
                $hour = isset($entry['time']['hour']) ? (int) $entry['time']['hour'] : 0;
                $minute = (int) ($entry['time']['minute'] ?? $entry['time']['minutes'] ?? 0);
            } elseif (isset($entry['hour'])) {
                $hour = (int) $entry['hour'];
            } elseif ($legacy && isset($entry['id'])) {
                // In v1 JSON the row ID is the local hour of day.
                $hour = (int) $entry['id'];
            } else {
                return 0;
            }
            if ($hour < 0 || $hour > 23 || $minute < 0 || $minute > 59) {
                return 0;
            }
        }

        return mktime($hour, $minute, 0, $month, $day, $year);
    }

    function vnstat_data_json_timestamp($entry, $type, $legacy)
    {
        if (isset($entry['timestamp']) && (int) $entry['timestamp'] > 0) {
            return (int) $entry['timestamp'];
        }

        return vnstat_data_json_timestamp_from_parts($entry, $type, $legacy);
    }

    function vnstat_data_summary_totals($rxKbytes, $txKbytes)
    {
        $rxKbytes = (int) floor($rxKbytes);
        $txKbytes = (int) floor($txKbytes);

        return [
            'totalrx' => (int) floor($rxKbytes / 1024),
            'totalrxk' => $rxKbytes % 1024,
            'totaltx' => (int) floor($txKbytes / 1024),
            'totaltxk' => $txKbytes % 1024,
        ];
    }

    function vnstat_data_icu_pattern($pattern)
    {
        $tokens = [
            '%a' => 'EEE',
            '%A' => 'EEEE',
            '%b' => 'LLL',
            '%B' => 'LLLL',
            '%d' => 'dd',
            '%e' => 'd',
            '%m' => 'MM',
            '%Y' => 'yyyy',
            '%H' => 'HH',
            '%k' => 'H',
            '%I' => 'hh',
            '%l' => 'h',
            '%M' => 'mm',
            '%p' => 'a',
        ];
        return preg_replace_callback('/%[a-zA-Z]|[a-zA-Z]+/', function ($match) use ($tokens) {
            return $tokens[$match[0]] ?? "'".$match[0]."'";
        }, $pattern);
    }

    function vnstat_data_php_date_pattern($pattern)
    {
        $tokens = [
            '%a' => 'D',
            '%A' => 'l',
            '%b' => 'M',
            '%B' => 'F',
            '%d' => 'd',
            '%e' => 'j',
            '%m' => 'm',
            '%Y' => 'Y',
            '%H' => 'H',
            '%k' => 'G',
            '%I' => 'h',
            '%l' => 'g',
            '%M' => 'i',
            '%p' => 'A',
        ];
        return preg_replace_callback('/%[a-zA-Z]|[a-zA-Z]/', function ($match) use ($tokens) {
            return $tokens[$match[0]] ?? '\\'.$match[0];
        }, $pattern);
    }

    function vnstat_data_format_time($pattern, $timestamp, $locale)
    {
        static $formatters = [];

        $timezone = date_default_timezone_get();
        $cacheKey = $locale.'|'.$timezone.'|'.$pattern;

        if (class_exists('IntlDateFormatter')) {
            if (!isset($formatters[$cacheKey])) {
                $formatters[$cacheKey] = new IntlDateFormatter(
                    $locale,
                    IntlDateFormatter::NONE,
                    IntlDateFormatter::NONE,
                    $timezone,
                    null,
                    vnstat_data_icu_pattern($pattern)
                );
            }

            if ($formatters[$cacheKey] instanceof IntlDateFormatter) {
                $formatted = $formatters[$cacheKey]->format($timestamp);
                if ($formatted !== false) {
                    return $formatted;
                }
            }
        }

        return date(vnstat_data_php_date_pattern($pattern), $timestamp);
    }

    function vnstat_data_top_img_label($timestamp, $locale)
    {
        if (!$timestamp) {
            return '';
        }

        return vnstat_data_format_time('%m/%d', $timestamp, $locale);
    }

    function vnstat_data_bucket_labels($type, $timestamp, $locale)
    {
        if ($timestamp <= 0) {
            return [
                'label' => '',
                'img_label' => '',
            ];
        }

        if ($type === 'day') {
            return [
                'label' => vnstat_data_format_time(__('datefmt_days'), $timestamp, $locale),
                'img_label' => vnstat_data_format_time(__('datefmt_days_img'), $timestamp, $locale),
            ];
        }

        if ($type === 'month') {
            return [
                'label' => vnstat_data_format_time(__('datefmt_months'), $timestamp, $locale),
                'img_label' => vnstat_data_format_time(__('datefmt_months_img'), $timestamp, $locale),
            ];
        }

        if ($type === 'hour') {
            // Remove the local minutes, keeping the correct offset in a repeated DST hour.
            $startTime = $timestamp - (int) date('i', $timestamp) * 60 - (int) date('s', $timestamp);
            $endTime = $startTime + 3600;

            return [
                'label' => vnstat_data_format_time(__('datefmt_hours'), $startTime, $locale).' - '.vnstat_data_format_time(__('datefmt_hours'), $endTime, $locale),
                'img_label' => vnstat_data_format_time(__('datefmt_hours_img'), $timestamp, $locale),
            ];
        }

        if ($type === 'top') {
            return [
                'label' => vnstat_data_format_time(__('datefmt_top'), $timestamp, $locale),
                'img_label' => vnstat_data_top_img_label($timestamp, $locale),
            ];
        }

        return [];
    }

    function vnstat_data_valid_counters($entry)
    {
        if (!is_array($entry)) {
            return false;
        }
        foreach (['rx', 'tx'] as $key) {
            $value = $entry[$key] ?? null;
            if (!is_numeric($value) || !is_finite((float) $value) || $value < 0) {
                return false;
            }
        }
        return true;
    }

    function vnstat_data_build_json_bucket(array $entries, $type, $useLabel, $locale, $legacy)
    {
        $bucket = [];
        $divisor = $legacy ? 1 : 1024;

        foreach ($entries as $entry) {
            if (!vnstat_data_valid_counters($entry)) {
                return null;
            }
            $timestamp = vnstat_data_json_timestamp($entry, $type, $legacy);
            if ($timestamp <= 0) {
                return null;
            }
            $row = [
                'time' => $timestamp,
                'rx' => $entry['rx'] / $divisor,
                'tx' => $entry['tx'] / $divisor,
                'act' => 1,
            ];

            if ($useLabel) {
                $row = array_merge($row, vnstat_data_bucket_labels($type, $timestamp, $locale));
            }

            $bucket[] = $row;
        }

        if ($type !== 'top') {
            usort($bucket, function ($left, $right) {
                return $right['time'] <=> $left['time'];
            });
        }
        return $bucket;
    }

    function vnstat_data_parse_json($json, $useLabel, array $appConfig)
    {
        $decoded = json_decode($json, true);
        $traffic = $decoded['interfaces'][0]['traffic'] ?? null;
        if (!is_array($traffic)) {
            return null;
        }

        // JSON v1 (vnStat 1.x) uses plural bucket keys and KiB counters.
        $legacy = in_array($decoded['jsonversion'] ?? null, [1, '1'], true);
        $divisor = $legacy ? 1 : 1024;
        $locale = isset($appConfig['locale']) ? $appConfig['locale'] : 'en_US.UTF-8';
        $data = vnstat_data_empty();
        $recognized = false;

        foreach (['hour', 'day', 'month', 'top'] as $type) {
            $key = $legacy ? $type.'s' : $type;
            if (!array_key_exists($key, $traffic)) {
                continue;
            }
            $entries = $traffic[$key];
            if (!is_array($entries)) {
                return null;
            }
            $data[$type] = vnstat_data_build_json_bucket($entries, $type, $useLabel, $locale, $legacy);
            if ($data[$type] === null) {
                return null;
            }
            $recognized = true;
        }

        if (array_key_exists('total', $traffic)) {
            if (!vnstat_data_valid_counters($traffic['total'])) {
                return null;
            }
            $data['summary'] = vnstat_data_summary_totals(
                $traffic['total']['rx'] / $divisor,
                $traffic['total']['tx'] / $divisor
            );
            $recognized = true;
        }

        return $recognized ? $data : null;
    }

    function vnstat_data_legacy_metric_row($timestamp, $rx, $tx, $act, $type, $useLabel, $locale)
    {
        $row = [
            'time' => $timestamp,
            'rx' => $rx,
            'tx' => $tx,
            'act' => $act,
        ];

        if ($useLabel) {
            $row = array_merge($row, vnstat_data_bucket_labels($type, (int) $timestamp, $locale));
        }

        return $row;
    }

    function vnstat_data_parse_legacy_lines(array $lines, $useLabel, array $appConfig)
    {
        $locale = isset($appConfig['locale']) ? $appConfig['locale'] : 'en_US.UTF-8';
        $data = vnstat_data_empty();
        $bucketTypes = ['d' => 'day', 'm' => 'month', 'h' => 'hour', 't' => 'top'];
        $totalKeys = ['totalrx', 'totaltx', 'totalrxk', 'totaltxk'];

        foreach ($lines as $line) {
            if (stripos(ltrim($line), 'error:') === 0) {
                return null;
            }
            $parts = explode(';', trim($line));
            if (!isset($parts[0], $parts[1]) || $parts[0] === '') {
                continue;
            }

            [$kind, $index] = $parts;
            if (!isset($bucketTypes[$kind])) {
                if (in_array($kind, $totalKeys, true) && !ctype_digit($index)) {
                    return null;
                }
                $data['summary'][$kind] = $index;
                continue;
            }

            $hourly = $kind === 'h';
            $columns = $hourly ? 5 : 8;
            $values = array_slice($parts, 1, $columns - 1);
            if (count($values) !== $columns - 1 || count(array_filter($values, 'ctype_digit')) !== count($values)) {
                return null;
            }

            $timestamp = (int) $parts[2];
            $rx = (int) $parts[3];
            $tx = (int) $parts[4];
            if (!$hourly) {
                $rx = $rx * 1024 + (int) $parts[5];
                $tx = $tx * 1024 + (int) $parts[6];
            }
            $active = $timestamp > 0 ? ($hourly ? 1 : (int) $parts[7]) : 0;
            $type = $bucketTypes[$kind];
            $data[$type][$index] = vnstat_data_legacy_metric_row($timestamp, $rx, $tx, $active, $type, $useLabel, $locale);
        }

        foreach (['day', 'month', 'hour'] as $type) {
            usort($data[$type], function ($left, $right) {
                return $right['time'] <=> $left['time'];
            });
        }

        foreach ($bucketTypes as $type) {
            if ($data[$type] !== []) {
                return $data;
            }
        }
        foreach ($totalKeys as $key) {
            if (isset($data['summary'][$key])) {
                return $data;
            }
        }
        return null;
    }

    function vnstat_data_fetch($iface, array $appConfig, $useLabel = true)
    {
        $jsonOutput = vnstat_data_run_command('--json -i '.escapeshellarg($iface), $appConfig);
        if ($jsonOutput !== '') {
            $jsonData = vnstat_data_parse_json($jsonOutput, $useLabel, $appConfig);
            if (is_array($jsonData)) {
                return $jsonData;
            }
        }

        foreach (['--exportdb', '--dumpdb'] as $option) {
            $output = vnstat_data_run_command($option.' -i '.escapeshellarg($iface), $appConfig);
            if ($output !== '') {
                $data = vnstat_data_parse_legacy_lines(explode("\n", $output), $useLabel, $appConfig);
                if ($data !== null) {
                    return $data;
                }
            }
        }

        $data = vnstat_data_parse_legacy_lines(vnstat_data_read_dump($iface, $appConfig), $useLabel, $appConfig);
        if ($data !== null) {
            return $data;
        }

        throw new RuntimeException(__('Traffic data is unavailable. Check the vnStat service and interface configuration.'));
    }
