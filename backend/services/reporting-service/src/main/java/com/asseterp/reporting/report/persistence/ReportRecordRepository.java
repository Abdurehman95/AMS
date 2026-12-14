package com.asseterp.reporting.report.persistence;

import com.asseterp.reporting.report.domain.ReportRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReportRecordRepository extends JpaRepository<ReportRecord, Long> {

    @Query("""
            SELECT r FROM ReportRecord r
            WHERE (:reportType IS NULL OR r.reportType = :reportType)
              AND (:generatedBy IS NULL OR r.generatedBySubjectId = :generatedBy)
            """)
    Page<ReportRecord> search(
            @Param("reportType") String reportType,
            @Param("generatedBy") String generatedBy,
            Pageable pageable);
}

