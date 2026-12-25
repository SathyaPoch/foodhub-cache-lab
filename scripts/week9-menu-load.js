import http from 'k6/http';
import { check, sleep } from 'k6';

const vus = Number(__ENV.VUS ?? 30);
const baseUrl = __ENV.BASE_URL ?? 'http://localhost:3000';

export const options = {
  vus,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(99)<1000'],
  },
};

export default function () {
  const response = http.get(`${baseUrl}/v1/restaurants/1/menu`);
  check(response, {
    'status is 200': res => res.status === 200,
  });
  sleep(1);
}

export function handleSummary(data) {
  const duration = data.metrics.http_req_duration.values;
  const requests = data.metrics.http_reqs.values;

  return {
    stdout: [
      '',
      `FoodHub menu load-test (${vus} VUs)`,
      `p50: ${(duration.med / 1000).toFixed(3)} s`,
      `p95: ${(duration['p(95)'] / 1000).toFixed(3)} s`,
      `p99: ${(duration['p(99)'] / 1000).toFixed(3)} s`,
      `requests/s: ${requests.rate.toFixed(2)}`,
      '',
    ].join('\n'),
  };
}
