<<<<<<< HEAD
import "./register-paths";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { Logger, ValidationPipe } from "@nestjs/common";
import { HttpExceptionFilter, validationExceptionFactory } from "@app/filter";
import { ConfigService } from "@nestjs/config";
import * as express from "express";
import { existsSync } from "fs";
import { join } from "path";
import {
  DocumentBuilder,
  SwaggerDocumentOptions,
  SwaggerModule,
} from "@nestjs/swagger";
import helmet from "helmet";
import { swaggerBasicAuth } from "./middleware/swagger-auth.middleware";

// import { EncryptionInterceptor } from "middleware/encrypt.middleware";
// import { DecryptInterceptor } from "middleware/decrypt.middleware";


async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // app.useGlobalInterceptors(new DecryptInterceptor());
  // app.useGlobalInterceptors(new EncryptionInterceptor());

  app.use(helmet());
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.enableCors({ origin: true, credentials: true });
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  const config = app.get(ConfigService);

  const globalPrefix = "v1";
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.PORT || 1914;
  await app.startAllMicroservices();

  const configSwag = new DocumentBuilder()
    .setTitle("stoqaa API")
    .setDescription(
      `
      Authentication tokens information:
      - Access Token expiration: 1 day
      - Refresh Token expiration: 1 month
    `
    )
    .setVersion("1.0")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        name: "Authorization",
        in: "header",
      },
      "access-token" // name of security scheme
    )
    .build();

  const options: SwaggerDocumentOptions = {
    operationIdFactory: (controllerKey: string, methodKey: string) => methodKey,
  };
  const document = SwaggerModule.createDocument(app, configSwag, options);

  const swaggerUser = config.get<string>("SWAGGER_USER");
  const swaggerPassword = config.get<string>("SWAGGER_PASSWORD");

  if (swaggerUser && swaggerPassword) {
    const protect = swaggerBasicAuth(swaggerUser, swaggerPassword);
    app.use("/docs", protect);
    app.use("/docs-json", protect);
    SwaggerModule.setup("docs", app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        filter: true,
        showRequestDuration: true,
        displayRequestDuration: true,
        displayResponseTime: true,
        displayResponseStatusCode: true,
        displayResponseStatus: true,
      },
    });
    Logger.log("Swagger protected with HTTP Basic Auth at /docs");
  } else {
    Logger.warn(
      "Swagger disabled: set SWAGGER_USER and SWAGGER_PASSWORD in .env to enable /docs",
    );
  }

  const docsBuildPath = [
    join(__dirname, "..", "..", "website", "build"),
    join(process.cwd(), "website", "build"),
  ].find((p) => existsSync(join(p, "index.html")));

  if (docsBuildPath) {
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.use(
      "/api-documentation",
      express.static(docsBuildPath, {
        index: "index.html",
        redirect: false,
      }),
    );

    Logger.log("API documentation at /api-documentation/ (public)");
  } else {
    Logger.warn(
      "API documentation not available — website/build missing in the image",
    );
  }

  await app.listen(port, () => {
    Logger.log("Listening at http://localhost:" + port + "/" + globalPrefix);
    if (swaggerUser && swaggerPassword) {
      Logger.log("Swagger at http://localhost:" + port + "/docs");
    }
    if (docsBuildPath) {
      Logger.log(
        "API documentation at http://localhost:" + port + "/api-documentation/",
      );
    }
    Logger.log(`Running in ${config.get("environment")} mode`);
  });
}
bootstrap();
=======
import "./register-paths";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { Logger, ValidationPipe } from "@nestjs/common";
import { HttpExceptionFilter, validationExceptionFactory } from "@app/filter";
import { ConfigService } from "@nestjs/config";
import * as express from "express";
import { existsSync } from "fs";
import { join } from "path";
import {
  DocumentBuilder,
  SwaggerDocumentOptions,
  SwaggerModule,
} from "@nestjs/swagger";
import helmet from "helmet";
import { swaggerBasicAuth } from "./middleware/swagger-auth.middleware";

// import { EncryptionInterceptor } from "middleware/encrypt.middleware";
// import { DecryptInterceptor } from "middleware/decrypt.middleware";


async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // app.useGlobalInterceptors(new DecryptInterceptor());
  // app.useGlobalInterceptors(new EncryptionInterceptor());

  app.use(
    helmet({
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
      originAgentCluster: false,
      contentSecurityPolicy: {
        useDefaults: true,
        directives: { upgradeInsecureRequests: null },
      },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.enableCors({ origin: true, credentials: true });
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  const config = app.get(ConfigService);

  const globalPrefix = "v1";
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.PORT || 1914;
  await app.startAllMicroservices();

  const configSwag = new DocumentBuilder()
    .setTitle("stoqaa API")
    .setDescription(
      `
      Authentication tokens information:
      - Access Token expiration: 1 day
      - Refresh Token expiration: 1 month
    `
    )
    .setVersion("1.0")
    .addBearerAuth(
      {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        name: "Authorization",
        in: "header",
      },
      "access-token" // name of security scheme
    )
    .build();

  const options: SwaggerDocumentOptions = {
    operationIdFactory: (controllerKey: string, methodKey: string) => methodKey,
  };
  const document = SwaggerModule.createDocument(app, configSwag, options);

  const swaggerUser = config.get<string>("SWAGGER_USER");
  const swaggerPassword = config.get<string>("SWAGGER_PASSWORD");

  if (swaggerUser && swaggerPassword) {
    const protect = swaggerBasicAuth(swaggerUser, swaggerPassword);
    app.use("/docs", protect);
    app.use("/docs-json", protect);
    SwaggerModule.setup("docs", app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        filter: true,
        showRequestDuration: true,
        displayRequestDuration: true,
        displayResponseTime: true,
        displayResponseStatusCode: true,
        displayResponseStatus: true,
      },
    });
    Logger.log("Swagger protected with HTTP Basic Auth at /docs");
  } else {
    Logger.warn(
      "Swagger disabled: set SWAGGER_USER and SWAGGER_PASSWORD in .env to enable /docs",
    );
  }

  const docsBuildPath = [
    join(__dirname, "..", "..", "website", "build"),
    join(process.cwd(), "website", "build"),
  ].find((p) => existsSync(join(p, "index.html")));

  if (docsBuildPath) {
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.use(
      "/api-documentation",
      express.static(docsBuildPath, {
        index: "index.html",
        redirect: false,
      }),
    );

    Logger.log("API documentation at /api-documentation/ (public)");
  } else {
    Logger.warn(
      "API documentation not available — website/build missing in the image",
    );
  }

  await app.listen(port, '0.0.0.0', () => {
    Logger.log("Listening at http://localhost:" + port + "/" + globalPrefix);
    if (swaggerUser && swaggerPassword) {
      Logger.log("Swagger at http://localhost:" + port + "/docs");
    }
    if (docsBuildPath) {
      Logger.log(
        "API documentation at http://localhost:" + port + "/api-documentation/",
      );
    }
    Logger.log(`Running in ${config.get("environment")} mode`);
  });
}
bootstrap();
>>>>>>> feature-x
