import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TaskProject } from '../../database/entities/task-project.entity';
import { Project } from '../../database/entities/project.entity';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(TaskProject)
    private readonly taskProjectRepository: Repository<TaskProject>,
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>
  ) {}

  async getCollaboratorsWithMultipleTasks() {
    const assignments = await this.taskProjectRepository.find({
      relations: ['employee', 'project', 'task', 'task.state']
    });

    const grouped = new Map<string, { employee: any; tasks: any[] }>();

    for (const assignment of assignments) {
      if (!assignment.employee) continue;
      const key = assignment.employee.id;
      if (!grouped.has(key)) {
        grouped.set(key, {
          employee: {
            id: assignment.employee.id,
            firstName: assignment.employee.firstName,
            lastName: assignment.employee.lastName,
            email: assignment.employee.email
          },
          tasks: []
        });
      }
      grouped.get(key)?.tasks.push({
        taskId: assignment.task.id,
        description: assignment.task.description,
        state: assignment.task.state.description,
        project: {
          id: assignment.project.id,
          name: assignment.project.name
        }
      });
    }

    return Array.from(grouped.values()).filter((item) => item.tasks.length > 1);
  }

  async getDelayedProjects() {
    const projects = await this.projectsRepository.find({
      relations: ['taskAssignments', 'taskAssignments.task', 'taskAssignments.task.state']
    });

    const today = new Date();
    return projects
      .map((project) => {
        const estimated = new Date(project.estimatedDate);
        const finished = project.endDate ? new Date(project.endDate) : null;
        const referenceDate = finished ?? today;
        const diffMs = referenceDate.getTime() - estimated.getTime();
        const delayDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const uniqueTasks = new Map<string, { completed: boolean }>();
        project.taskAssignments?.forEach((assignment) => {
          uniqueTasks.set(assignment.task.id, {
            completed: assignment.task.state.description === 'COMPLETADA'
          });
        });
        const pendingTasks = Array.from(uniqueTasks.values()).filter((task) => !task.completed)
          .length;
        return {
          id: project.id,
          name: project.name,
          estimatedDate: project.estimatedDate,
          delayDays,
          pendingTasks
        };
      })
      .filter((project) => project.delayDays > 0);
  }

  async getProjectProgress(projectId: string) {
    const project = await this.projectsRepository.findOne({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundException('Proyecto no encontrado');
    }

    const assignments = await this.taskProjectRepository.find({
      where: { project: { id: projectId } },
      relations: ['task', 'task.state']
    });

    const uniqueTasks = new Map<string, string>();
    assignments.forEach((assignment) => {
      uniqueTasks.set(assignment.task.id, assignment.task.state.description);
    });

    const totalTasks = uniqueTasks.size;
    const stateCounters: Record<string, number> = {};
    uniqueTasks.forEach((state) => {
      stateCounters[state] = (stateCounters[state] ?? 0) + 1;
    });

    const result = Object.entries(stateCounters).map(([state, count]) => ({
      state,
      count,
      percentage: totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0
    }));

    return {
      project: { id: project.id, name: project.name },
      totalTasks,
      states: result
    };
  }
}