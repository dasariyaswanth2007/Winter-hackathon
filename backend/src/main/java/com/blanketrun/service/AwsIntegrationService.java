package com.blanketrun.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.SendMessageRequest;

import java.net.URI;
import java.time.Duration;
import java.util.Map;

@Service
public class AwsIntegrationService {
    private static final Logger log = LoggerFactory.getLogger(AwsIntegrationService.class);

    @Value("${blanketrun.aws.region:us-east-1}")
    private String region;

    @Value("${blanketrun.aws.s3-bucket:}")
    private String s3Bucket;

    @Value("${blanketrun.aws.sqs-queue-url:}")
    private String sqsQueueUrl;

    @Value("${blanketrun.aws.endpoint-override:}")
    private String endpointOverride;

    public Map<String, Object> createPresignedUploadUrl(String fileName, String contentType) {
        String objectKey = "uploads/" + System.currentTimeMillis() + "-" + fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (s3Bucket == null || s3Bucket.isBlank()) {
            return Map.of(
                    "configured", false,
                    "objectKey", objectKey,
                    "message", "S3_BUCKET_NAME not configured; using local development mode."
            );
        }

        S3Presigner.Builder builder = S3Presigner.builder()
                .region(Region.of(region))
                .credentialsProvider(DefaultCredentialsProvider.create());
        if (endpointOverride != null && !endpointOverride.isBlank()) {
            builder.endpointOverride(URI.create(endpointOverride));
        }

        try (S3Presigner presigner = builder.build()) {
            PutObjectRequest putReq = PutObjectRequest.builder()
                    .bucket(s3Bucket)
                    .key(objectKey)
                    .contentType(contentType)
                    .build();
            PutObjectPresignRequest presignReq = PutObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofMinutes(10))
                    .putObjectRequest(putReq)
                    .build();
            String url = presigner.presignPutObject(presignReq).url().toString();
            return Map.of(
                    "configured", true,
                    "uploadUrl", url,
                    "objectKey", objectKey
            );
        }
    }

    public boolean publishNotificationEvent(String eventType, String payloadJson) {
        if (sqsQueueUrl == null || sqsQueueUrl.isBlank()) {
            log.info("SQS queue URL not configured; skipping async dispatch for event {}", eventType);
            return false;
        }
        var builder = SqsClient.builder()
                .region(Region.of(region))
                .credentialsProvider(DefaultCredentialsProvider.create());
        if (endpointOverride != null && !endpointOverride.isBlank()) {
            builder.endpointOverride(URI.create(endpointOverride));
        }
        try (SqsClient sqs = builder.build()) {
            sqs.sendMessage(SendMessageRequest.builder()
                    .queueUrl(sqsQueueUrl)
                    .messageBody(payloadJson)
                    .build());
            return true;
        } catch (Exception ex) {
            log.error("Failed to publish SQS event {}: {}", eventType, ex.getMessage());
            return false;
        }
    }
}

