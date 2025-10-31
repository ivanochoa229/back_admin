import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthColumns1700000000000 implements MigrationInterface {
  name = 'AddAuthColumns1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE empleado
        ADD COLUMN IF NOT EXISTS correo_electronico VARCHAR(120),
        ADD COLUMN IF NOT EXISTS telefono VARCHAR(30),
        ADD COLUMN IF NOT EXISTS password_hash VARCHAR(120),
        ADD COLUMN IF NOT EXISTS activo BOOLEAN DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_empleado_correo ON empleado (correo_electronico);`);
    await queryRunner.query(`
      ALTER TABLE evolucion_tarea
        ADD COLUMN IF NOT EXISTS descripcion_cambio VARCHAR(255);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE evolucion_tarea
        DROP COLUMN IF EXISTS descripcion_cambio;
    `);
    await queryRunner.query('DROP INDEX IF EXISTS idx_empleado_correo;');
    await queryRunner.query(`
      ALTER TABLE empleado
        DROP COLUMN IF EXISTS correo_electronico,
        DROP COLUMN IF EXISTS telefono,
        DROP COLUMN IF EXISTS password_hash,
        DROP COLUMN IF EXISTS activo,
        DROP COLUMN IF EXISTS creado_en;
    `);
  }
}