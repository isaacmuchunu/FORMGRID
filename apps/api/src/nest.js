// Optional NestJS HTTP adapter for the same tested domain services and API routes.
import 'reflect-metadata';
import {Controller,All,Req,Res,Module} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {createApplication} from './http.js';
const core=await createApplication();
class GatewayController {dispatch(req,res){return core.handler(req,res)}}
Controller()(GatewayController);All('{*path}')(GatewayController.prototype,'dispatch',Object.getOwnPropertyDescriptor(GatewayController.prototype,'dispatch'));Req()(GatewayController.prototype,'dispatch',0);Res()(GatewayController.prototype,'dispatch',1);
class AppModule{};Module({controllers:[GatewayController]})(AppModule);
const app=await NestFactory.create(AppModule,{bodyParser:false});await app.listen(core.config.port,core.config.host);core.worker.start();core.mail.start();core.forms.retention.start();core.objects.start();core.siem.start();let closing=false;async function stop(){if(closing)return;closing=true;await app.close();await core.close();process.exit(0)}process.on('SIGINT',stop);process.on('SIGTERM',stop);
