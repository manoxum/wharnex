package migration

import (
	"context"
	"database/sql"
	"fmt"
	"kernl.local/harness/backend/internal/persistence"
)

// These shipped, retired Orchestrator tables are copied as inert history.
// They do not enable the removed workspace or add executable task surfaces.
var historicalSQLite = map[string]string{
	"harness_orchestrator_plans": `CREATE TABLE harness_orchestrator_plans (id text PRIMARY KEY NOT NULL, project_path text NOT NULL,status text NOT NULL,created_at timestamp NOT NULL,updated_at timestamp NOT NULL,payload json NOT NULL)`,
	"harness_task_dependencies":  `CREATE TABLE harness_task_dependencies (task_id text NOT NULL,depends_on_task_id text NOT NULL,PRIMARY KEY(task_id,depends_on_task_id))`,
	"harness_task_runs":          `CREATE TABLE harness_task_runs (id text PRIMARY KEY NOT NULL,task_id text NOT NULL,project_path text NOT NULL,attempt integer NOT NULL,status text NOT NULL,started_at timestamp NOT NULL,completed_at timestamp,payload json NOT NULL)`,
}

func prepareHistorical(ctx context.Context, source []table, target *sql.DB) error {
	existing, err := catalog(ctx, target)
	if err != nil {
		return err
	}
	present := map[string]bool{}
	for _, item := range existing {
		present[item.name] = true
	}
	for _, item := range source {
		ddl, known := historicalSQLite[item.name]
		if !known || present[item.name] {
			continue
		}
		if !persistence.IsSQLiteDB(target) {
			return fmt.Errorf("rollback requires the compatible empty pre-migration schema for historical table %s", item.name)
		}
		if _, err = target.ExecContext(ctx, ddl); err != nil {
			return err
		}
	}
	return nil
}
func aligned(source, target table) table {
	result := table{name: target.name, columns: source.columns, types: make([]string, len(source.columns))}
	for i, column := range source.columns {
		for j, other := range target.columns {
			if column == other {
				result.types[i] = target.types[j]
				break
			}
		}
	}
	return result
}
