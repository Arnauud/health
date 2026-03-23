import type { HealthRecord } from "@prisma/client";

type RecordsTableProps = {
  records: HealthRecord[];
};

export function RecordsTable({ records }: RecordsTableProps) {
  if (records.length === 0) {
    return <p className="panel">No records found for this filter.</p>;
  }

  return (
    <div className="panel table-wrap">
      <table>
        <thead>
          <tr>
            <th>metricType</th>
            <th>sourceName</th>
            <th>unit</th>
            <th>valueNumber</th>
            <th>valueText</th>
            <th>startAt</th>
            <th>endAt</th>
            <th>sourceRecordKey</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.metricType}</td>
              <td>{record.sourceName ?? "-"}</td>
              <td>{record.unit ?? "-"}</td>
              <td>{record.valueNumber ?? "-"}</td>
              <td>{record.valueText ?? "-"}</td>
              <td>{record.startAt.toLocaleString()}</td>
              <td>{record.endAt.toLocaleString()}</td>
              <td className="mono">{record.sourceRecordKey}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
